using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;

namespace MultiMart.Api.Endpoints;

public sealed class RegisterRequest
{
    [Required, StringLength(120, MinimumLength = 2)] public string Name { get; init; } = "";
    [Required, EmailAddress, StringLength(200)] public string Email { get; init; } = "";
    [Phone, StringLength(30)] public string? Phone { get; init; }
    [Required, StringLength(100, MinimumLength = 8)] public string Password { get; init; } = "";
}

public sealed class LoginRequest
{
    /// <summary>Email address or username.</summary>
    [Required, StringLength(200)] public string Login { get; init; } = "";
    [Required] public string Password { get; init; } = "";
}

public sealed class RefreshRequest
{
    [Required] public string RefreshToken { get; init; } = "";
}

public sealed class UpdateProfileRequest
{
    [Required, StringLength(120, MinimumLength = 2)] public string Name { get; init; } = "";
    [Phone, StringLength(30)] public string? Phone { get; init; }
}

public sealed class ChangePasswordRequest
{
    [Required] public string CurrentPassword { get; init; } = "";
    [Required, StringLength(100, MinimumLength = 8)] public string NewPassword { get; init; } = "";
}

public static class AuthEndpoints
{
    public const string RateLimitPolicy = "auth";

    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/auth").WithTags("Auth");

        g.MapPost("/register", Register).Validate<RegisterRequest>().RequireRateLimiting(RateLimitPolicy);
        g.MapPost("/login", Login).Validate<LoginRequest>().RequireRateLimiting(RateLimitPolicy);
        g.MapPost("/refresh", Refresh).Validate<RefreshRequest>().RequireRateLimiting(RateLimitPolicy);
        g.MapPost("/logout", Logout).Validate<RefreshRequest>();
        g.MapGet("/me", Me).RequireAuthorization();
        g.MapPut("/me", UpdateMe).Validate<UpdateProfileRequest>().RequireAuthorization();
        g.MapPost("/change-password", ChangePassword).Validate<ChangePasswordRequest>().RequireAuthorization();
    }

    private static string Normalize(string email) => email.Trim().ToLowerInvariant();

    private static async Task<IResult> Register(RegisterRequest req, AppDbContext db, PasswordService pw,
        TokenService tokens, AuditService audit)
    {
        var email = Normalize(req.Email);
        if (await db.Users.AnyAsync(u => u.Email == email))
            return Problems.Conflict("An account with this email already exists.");

        // New customers can sign in, but see products only after the store admin approves them.
        var user = new User
        {
            Name = req.Name.Trim(), Email = email, Phone = req.Phone, Role = UserRole.Customer,
            ApprovalStatus = ApprovalStatus.Pending,
        };
        user.PasswordHash = pw.Hash(user, req.Password);
        db.Users.Add(user);
        await db.SaveChangesAsync();

        audit.Log(user.Id, "user.registered");
        await db.SaveChangesAsync();
        return Results.Ok(await tokens.IssueAsync(user));
    }

    private static async Task<IResult> Login(LoginRequest req, AppDbContext db, PasswordService pw,
        TokenService tokens, AuditService audit)
    {
        var login = Normalize(req.Login);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == login || u.Username == login);
        if (user is null || !pw.Verify(user, req.Password))
            return Problems.Unauthorized("Invalid username/email or password.");
        if (!user.IsActive)
            return Problems.Forbidden("This account has been suspended. Please contact the store.");
        if (user.ApprovalStatus == ApprovalStatus.Rejected)
            return Problems.Forbidden("Your registration was not approved. Please contact the store.");

        audit.Log(user.Id, "user.login");
        return Results.Ok(await tokens.IssueAsync(user));
    }

    private static async Task<IResult> Refresh(RefreshRequest req, TokenService tokens) =>
        await tokens.RefreshAsync(req.RefreshToken) is { } response
            ? Results.Ok(response)
            : Problems.Unauthorized("Your session has expired. Please sign in again.");

    private static async Task<IResult> Logout(RefreshRequest req, TokenService tokens)
    {
        await tokens.RevokeAsync(req.RefreshToken);
        return Results.NoContent();
    }

    private static async Task<IResult> Me(ClaimsPrincipal principal, AppDbContext db)
    {
        var user = await db.Users.FindAsync(principal.UserId());
        return user is null ? Problems.NotFound("User") : Results.Ok(await TokenService.ToDtoAsync(db, user));
    }

    private static async Task<IResult> UpdateMe(UpdateProfileRequest req, ClaimsPrincipal principal, AppDbContext db)
    {
        var user = await db.Users.FindAsync(principal.UserId());
        if (user is null) return Problems.NotFound("User");
        user.Name = req.Name.Trim();
        user.Phone = req.Phone;
        await db.SaveChangesAsync();
        return Results.Ok(await TokenService.ToDtoAsync(db, user));
    }

    private static async Task<IResult> ChangePassword(ChangePasswordRequest req, ClaimsPrincipal principal,
        AppDbContext db, PasswordService pw, TokenService tokens, AuditService audit)
    {
        var user = await db.Users.FindAsync(principal.UserId());
        if (user is null) return Problems.NotFound("User");
        if (!pw.Verify(user, req.CurrentPassword))
            return Problems.BadRequest("Current password is incorrect.");

        user.PasswordHash = pw.Hash(user, req.NewPassword);
        audit.Log(user.Id, "user.password_changed");
        await db.SaveChangesAsync();
        await tokens.RevokeAllAsync(user.Id);
        return Results.NoContent();
    }
}
