using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;

namespace MultiMart.Api.Infrastructure;

public sealed class JwtOptions
{
    public string Issuer { get; set; } = "MultiMart";
    public string Audience { get; set; } = "MultiMart.App";
    /// <summary>HMAC signing key, at least 32 characters. Never commit a production key.</summary>
    public string Key { get; set; } = "";
    public int AccessTokenMinutes { get; set; } = 30;
    public int RefreshTokenDays { get; set; } = 14;

    public SymmetricSecurityKey SigningKey => new(Encoding.UTF8.GetBytes(Key));
}

public static class Policies
{
    public const string BusinessAdmin = nameof(UserRole.BusinessAdmin);
    public const string Customer = nameof(UserRole.Customer);
}

public static class ClaimsPrincipalExtensions
{
    public static int UserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(JwtRegisteredClaimNames.Sub)
                  ?? throw new InvalidOperationException("Authenticated user has no 'sub' claim."));
}

public sealed record UserDto(
    int Id,
    string Name,
    string Email,
    string? Phone,
    UserRole Role,
    int? BusinessId,
    string? BusinessName,
    BusinessStatus? BusinessStatus,
    ApprovalStatus ApprovalStatus,
    string? Username);

public sealed record AuthResponse(string AccessToken, string RefreshToken, DateTime AccessTokenExpiresAt, UserDto User);

public sealed class TokenService(AppDbContext db, IOptions<JwtOptions> options, TimeProvider clock)
{
    private readonly JwtOptions _jwt = options.Value;

    public async Task<AuthResponse> IssueAsync(User user)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var expires = now.AddMinutes(_jwt.AccessTokenMinutes);

        var accessToken = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = _jwt.Issuer,
            Audience = _jwt.Audience,
            IssuedAt = now,
            NotBefore = now,
            Expires = expires,
            Claims = new Dictionary<string, object>
            {
                [JwtRegisteredClaimNames.Sub] = user.Id.ToString(),
                [JwtRegisteredClaimNames.Email] = user.Email,
                ["name"] = user.Name,
                ["role"] = user.Role.ToString(),
            },
            SigningCredentials = new SigningCredentials(_jwt.SigningKey, SecurityAlgorithms.HmacSha256),
        });

        var rawRefresh = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = Hash(rawRefresh),
            ExpiresAt = now.AddDays(_jwt.RefreshTokenDays),
        });
        await db.SaveChangesAsync();

        return new AuthResponse(accessToken, rawRefresh, expires, await ToDtoAsync(db, user));
    }

    /// <summary>Rotates a refresh token: the old one is revoked and a new pair is issued.</summary>
    public async Task<AuthResponse?> RefreshAsync(string rawRefreshToken)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var hash = Hash(rawRefreshToken);
        var token = await db.RefreshTokens.Include(t => t.User).FirstOrDefaultAsync(t => t.TokenHash == hash);
        if (token is null || token.RevokedAt is not null || token.ExpiresAt <= now || !token.User.IsActive)
            return null;

        token.RevokedAt = now;
        return await IssueAsync(token.User);
    }

    public async Task RevokeAsync(string rawRefreshToken)
    {
        var hash = Hash(rawRefreshToken);
        var token = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash);
        if (token is { RevokedAt: null })
        {
            token.RevokedAt = clock.GetUtcNow().UtcDateTime;
            await db.SaveChangesAsync();
        }
    }

    /// <summary>Revokes every refresh token of a user, e.g. when the account is suspended.</summary>
    public Task RevokeAllAsync(int userId) =>
        db.RefreshTokens.Where(t => t.UserId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, clock.GetUtcNow().UtcDateTime));

    public static async Task<UserDto> ToDtoAsync(AppDbContext db, User user)
    {
        var business = user.Role == UserRole.BusinessAdmin
            ? await db.Businesses.Where(b => b.OwnerId == user.Id)
                .Select(b => new { b.Id, b.Name, b.Status }).FirstOrDefaultAsync()
            : null;
        return new UserDto(user.Id, user.Name, user.Email, user.Phone, user.Role,
            business?.Id, business?.Name, business?.Status, user.ApprovalStatus, user.Username);
    }

    private static string Hash(string raw) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
}

public sealed class PasswordService
{
    private readonly PasswordHasher<User> _hasher = new();

    public string Hash(User user, string password) => _hasher.HashPassword(user, password);

    /// <summary>Returns false if the password is wrong. Re-hashes in place when the stored hash uses old settings.</summary>
    public bool Verify(User user, string password)
    {
        var result = _hasher.VerifyHashedPassword(user, user.PasswordHash, password);
        if (result == PasswordVerificationResult.SuccessRehashNeeded)
            user.PasswordHash = _hasher.HashPassword(user, password);
        return result != PasswordVerificationResult.Failed;
    }
}
