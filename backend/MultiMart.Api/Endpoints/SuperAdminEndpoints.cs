using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;

namespace MultiMart.Api.Endpoints;

public sealed record PlatformDashboardDto(
    int TotalBusinesses, int ActiveBusinesses, int PendingBusinesses, int SuspendedBusinesses,
    int TotalCustomers, int TotalOrders, decimal TotalSales);

public sealed record BusinessAdminRowDto(
    int Id, string Name, string? Category, BusinessStatus Status, string? StatusReason, DateTime CreatedAt,
    int OwnerId, string OwnerName, string OwnerEmail, string? OwnerPhone, bool OwnerIsActive);

public sealed record BusinessPerformanceDto(int Products, int Orders, int DeliveredOrders, decimal Sales, int Customers);

public sealed record BusinessDetailDto(BusinessAdminRowDto Business, string? Description, string? Phone, string? Address, BusinessPerformanceDto Performance);

public sealed class CreateBusinessRequest
{
    [Required, StringLength(120, MinimumLength = 2)] public string AdminName { get; init; } = "";
    [Required, EmailAddress, StringLength(200)] public string AdminEmail { get; init; } = "";
    [Phone, StringLength(30)] public string? AdminPhone { get; init; }
    [Required, StringLength(100, MinimumLength = 8)] public string AdminPassword { get; init; } = "";
    [Required, StringLength(150, MinimumLength = 2)] public string BusinessName { get; init; } = "";
    [StringLength(1000)] public string? Description { get; init; }
    public int? BusinessCategoryId { get; init; }
    [Phone, StringLength(30)] public string? Phone { get; init; }
    [StringLength(300)] public string? Address { get; init; }
}

public sealed class StatusReasonRequest
{
    [StringLength(500)] public string? Reason { get; init; }
}

public sealed class UserStatusRequest
{
    [Required] public bool? IsActive { get; init; }
}

public sealed record PlatformUserDto(int Id, string Name, string Email, string? Phone, UserRole Role, bool IsActive, DateTime CreatedAt, int OrderCount);

public sealed record AuditLogDto(int Id, int? UserId, string? UserEmail, int? BusinessId, string Action, string? Details, DateTime CreatedAt);

public static class SuperAdminEndpoints
{
    public static void MapSuperAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/superadmin").WithTags("Super Admin").RequireAuthorization(Policies.SuperAdmin);

        g.MapGet("/dashboard", async (AppDbContext db) =>
        {
            var statusCounts = await db.Businesses.GroupBy(b => b.Status)
                .Select(x => new { Status = x.Key, Count = x.Count() }).ToListAsync();
            int Count(BusinessStatus s) => statusCounts.FirstOrDefault(x => x.Status == s)?.Count ?? 0;
            var deliveredTotals = await db.Orders.Where(o => o.Status == OrderStatus.Delivered).Select(o => o.Total).ToListAsync();

            return new PlatformDashboardDto(
                statusCounts.Sum(x => x.Count), Count(BusinessStatus.Active), Count(BusinessStatus.Pending),
                Count(BusinessStatus.Suspended),
                await db.Users.CountAsync(u => u.Role == UserRole.Customer),
                await db.Orders.CountAsync(),
                deliveredTotals.Sum());
        });

        // Business management
        g.MapGet("/businesses", async (AppDbContext db, BusinessStatus? status, string? search) =>
        {
            var q = db.Businesses.AsQueryable();
            if (status is not null) q = q.Where(b => b.Status == status);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                q = q.Where(b => b.Name.ToLower().Contains(term) || b.Owner.Email.Contains(term));
            }
            return await q.OrderByDescending(b => b.CreatedAt).Select(ToRow).ToListAsync();
        });

        g.MapGet("/businesses/{id:int}", async (int id, AppDbContext db) => await GetDetailAsync(db, id));

        g.MapPost("/businesses", async (CreateBusinessRequest req, AppDbContext db, PasswordService pw, AuditService audit, ClaimsPrincipal user) =>
        {
            var email = req.AdminEmail.Trim().ToLowerInvariant();
            if (await db.Users.AnyAsync(u => u.Email == email))
                return Problems.Conflict("An account with this email already exists.");
            if (req.BusinessCategoryId is { } catId && !await db.BusinessCategories.AnyAsync(c => c.Id == catId))
                return Problems.BadRequest("Business category was not found.");

            var admin = new User { Name = req.AdminName.Trim(), Email = email, Phone = req.AdminPhone, Role = UserRole.BusinessAdmin };
            admin.PasswordHash = pw.Hash(admin, req.AdminPassword);
            var business = new Business
            {
                Name = req.BusinessName.Trim(), Description = req.Description, BusinessCategoryId = req.BusinessCategoryId,
                Phone = req.Phone, Address = req.Address, Owner = admin, Status = BusinessStatus.Active,
            };
            db.Businesses.Add(business);
            await db.SaveChangesAsync();
            audit.Log(user.UserId(), "superadmin.business_created", business.Name, business.Id);
            await db.SaveChangesAsync();
            return Results.Created($"/api/superadmin/businesses/{business.Id}", (await GetDetailAsync(db, business.Id) as IValueHttpResult)?.Value);
        }).Validate<CreateBusinessRequest>();

        g.MapPut("/businesses/{id:int}", async (int id, UpdateBusinessRequest req, AppDbContext db, AuditService audit, ClaimsPrincipal user) =>
        {
            var business = await db.Businesses.FindAsync(id);
            if (business is null) return Problems.NotFound("Business");
            if (req.BusinessCategoryId is { } catId && !await db.BusinessCategories.AnyAsync(c => c.Id == catId))
                return Problems.BadRequest("Business category was not found.");

            business.Name = req.Name.Trim();
            business.Description = req.Description;
            business.Phone = req.Phone;
            business.Address = req.Address;
            business.BusinessCategoryId = req.BusinessCategoryId;
            audit.Log(user.UserId(), "superadmin.business_updated", business.Name, id);
            await db.SaveChangesAsync();
            return await GetDetailAsync(db, id);
        }).Validate<UpdateBusinessRequest>();

        MapStatusChange(g, "approve", BusinessStatus.Active, [BusinessStatus.Pending, BusinessStatus.Rejected]);
        MapStatusChange(g, "reject", BusinessStatus.Rejected, [BusinessStatus.Pending]);
        MapStatusChange(g, "suspend", BusinessStatus.Suspended, [BusinessStatus.Active]);
        MapStatusChange(g, "activate", BusinessStatus.Active, [BusinessStatus.Suspended]);

        // Users
        g.MapGet("/users", async (AppDbContext db, UserRole? role, string? search) =>
        {
            var q = db.Users.AsQueryable();
            if (role is not null) q = q.Where(u => u.Role == role);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                q = q.Where(u => u.Name.ToLower().Contains(term) || u.Email.Contains(term));
            }
            var users = await q.OrderByDescending(u => u.CreatedAt).Take(500)
                .Select(u => new { u.Id, u.Name, u.Email, u.Phone, u.Role, u.IsActive, u.CreatedAt }).ToListAsync();
            var ids = users.Select(u => u.Id).ToList();
            var orderCounts = await db.Orders.Where(o => ids.Contains(o.UserId)).GroupBy(o => o.UserId)
                .Select(x => new { x.Key, Count = x.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count);
            return users.Select(u => new PlatformUserDto(u.Id, u.Name, u.Email, u.Phone, u.Role, u.IsActive, u.CreatedAt,
                orderCounts.GetValueOrDefault(u.Id))).ToList();
        });

        g.MapPatch("/users/{id:int}/status", async (int id, UserStatusRequest req, AppDbContext db, TokenService tokens, AuditService audit, ClaimsPrincipal user) =>
        {
            var target = await db.Users.FindAsync(id);
            if (target is null) return Problems.NotFound("User");
            if (target.Role == UserRole.SuperAdmin) return Problems.BadRequest("Super Admin accounts cannot be suspended here.");

            target.IsActive = req.IsActive!.Value;
            audit.Log(user.UserId(), target.IsActive ? "superadmin.user_activated" : "superadmin.user_suspended", target.Email);
            await db.SaveChangesAsync();
            if (!target.IsActive) await tokens.RevokeAllAsync(target.Id);
            return Results.NoContent();
        }).Validate<UserStatusRequest>();

        // Platform settings: business categories
        g.MapPost("/business-categories", async (CategoryRequest req, AppDbContext db) =>
        {
            var name = req.Name.Trim();
            if (await db.BusinessCategories.AnyAsync(c => c.Name == name))
                return Problems.Conflict("This business category already exists.");
            var category = new BusinessCategory { Name = name };
            db.BusinessCategories.Add(category);
            await db.SaveChangesAsync();
            return Results.Created($"/api/business-categories/{category.Id}", new BusinessCategoryDto(category.Id, category.Name));
        }).Validate<CategoryRequest>();

        g.MapPut("/business-categories/{id:int}", async (int id, CategoryRequest req, AppDbContext db) =>
        {
            var category = await db.BusinessCategories.FindAsync(id);
            if (category is null) return Problems.NotFound("Business category");
            category.Name = req.Name.Trim();
            await db.SaveChangesAsync();
            return Results.Ok(new BusinessCategoryDto(category.Id, category.Name));
        }).Validate<CategoryRequest>();

        g.MapDelete("/business-categories/{id:int}", async (int id, AppDbContext db) =>
        {
            if (await db.Businesses.AnyAsync(b => b.BusinessCategoryId == id))
                return Problems.Conflict("This category is used by businesses and cannot be deleted.");
            var deleted = await db.BusinessCategories.Where(c => c.Id == id).ExecuteDeleteAsync();
            return deleted == 0 ? Problems.NotFound("Business category") : Results.NoContent();
        });

        g.MapGet("/audit-logs", async (AppDbContext db, int? businessId, int? take) =>
        {
            var q = db.AuditLogs.AsQueryable();
            if (businessId is not null) q = q.Where(a => a.BusinessId == businessId);
            var logs = await q.OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
                .Take(Math.Clamp(take ?? 100, 1, 500)).ToListAsync();
            var userIds = logs.Where(l => l.UserId != null).Select(l => l.UserId!.Value).Distinct().ToList();
            var emails = await db.Users.Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Email);
            return logs.Select(l => new AuditLogDto(l.Id, l.UserId, l.UserId is { } uid ? emails.GetValueOrDefault(uid) : null,
                l.BusinessId, l.Action, l.Details, l.CreatedAt)).ToList();
        });
    }

    private static void MapStatusChange(RouteGroupBuilder g, string action, BusinessStatus target, BusinessStatus[] allowedFrom) =>
        g.MapPost($"/businesses/{{id:int}}/{action}", async (int id, StatusReasonRequest? req, AppDbContext db, AuditService audit, ClaimsPrincipal user) =>
        {
            var business = await db.Businesses.FindAsync(id);
            if (business is null) return Problems.NotFound("Business");
            if (!allowedFrom.Contains(business.Status))
                return Problems.BadRequest($"A {business.Status} business cannot be changed with '{action}'.");

            business.Status = target;
            business.StatusReason = target == BusinessStatus.Active ? null : req?.Reason;
            audit.Log(user.UserId(), $"superadmin.business_{action}", req?.Reason, id);
            await db.SaveChangesAsync();
            return await GetDetailAsync(db, id);
        });

    private static readonly System.Linq.Expressions.Expression<Func<Business, BusinessAdminRowDto>> ToRow = b =>
        new BusinessAdminRowDto(b.Id, b.Name, b.BusinessCategory != null ? b.BusinessCategory.Name : null, b.Status,
            b.StatusReason, b.CreatedAt, b.OwnerId, b.Owner.Name, b.Owner.Email, b.Owner.Phone, b.Owner.IsActive);

    private static async Task<IResult> GetDetailAsync(AppDbContext db, int id)
    {
        var row = await db.Businesses.Where(b => b.Id == id).Select(ToRow).FirstOrDefaultAsync();
        if (row is null) return Problems.NotFound("Business");
        var extra = await db.Businesses.Where(b => b.Id == id).Select(b => new { b.Description, b.Phone, b.Address }).FirstAsync();

        var orders = await db.Orders.Where(o => o.BusinessId == id).Select(o => new { o.UserId, o.Status, o.Total }).ToListAsync();
        var delivered = orders.Where(o => o.Status == OrderStatus.Delivered).ToList();
        var performance = new BusinessPerformanceDto(
            await db.Products.CountAsync(p => p.BusinessId == id && p.IsActive), orders.Count, delivered.Count,
            delivered.Sum(o => o.Total), orders.Select(o => o.UserId).Distinct().Count());

        return Results.Ok(new BusinessDetailDto(row, extra.Description, extra.Phone, extra.Address, performance));
    }
}
