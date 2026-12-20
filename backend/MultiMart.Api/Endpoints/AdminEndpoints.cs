using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;
using MultiMart.Api.Services;

namespace MultiMart.Api.Endpoints;

public sealed record MyBusinessDto(
    int Id, string Name, string? Description, string? Phone, string? Address, string? LogoUrl,
    int? BusinessCategoryId, string? Category, BusinessStatus Status, string? StatusReason, DateTime CreatedAt);

public sealed class UpdateBusinessRequest
{
    [Required, StringLength(150, MinimumLength = 2)] public string Name { get; init; } = "";
    [StringLength(1000)] public string? Description { get; init; }
    [Phone, StringLength(30)] public string? Phone { get; init; }
    [StringLength(300)] public string? Address { get; init; }
    public int? BusinessCategoryId { get; init; }
}

public sealed class CategoryRequest
{
    [Required, StringLength(100, MinimumLength = 1)] public string Name { get; init; } = "";
}

public sealed class ProductRequest
{
    [Required, StringLength(200, MinimumLength = 1)] public string Name { get; init; } = "";
    [StringLength(2000)] public string? Description { get; init; }
    [Range(0, 10_000_000)] public decimal Price { get; init; }
    [Range(0, 1_000_000)] public int Stock { get; init; }
    public int? CategoryId { get; init; }
    [StringLength(100)] public string? Brand { get; init; }
    [StringLength(200)] public string? Sizes { get; init; }
    [StringLength(200)] public string? Colors { get; init; }
    [StringLength(100)] public string? Material { get; init; }
    public bool IsActive { get; init; } = true;
}

public sealed class CustomerStatusRequest
{
    [Required] public bool? IsActive { get; init; }
}

public sealed class StockRequest
{
    [Range(0, 1_000_000)] public int Stock { get; init; }
}

public sealed class OrderStatusRequest
{
    [Required] public OrderStatus? Status { get; init; }
}

public sealed record AdminProductDto(
    int Id, string Name, string? Description, decimal Price, int Stock, bool IsActive,
    int? CategoryId, string? CategoryName, string? Brand, string? Sizes, string? Colors, string? Material,
    IReadOnlyList<ProductMediaDto> Media, DateTime CreatedAt);

public sealed record BestSellerDto(int ProductId, string ProductName, int QuantitySold);

public sealed record AdminDashboardDto(
    decimal TotalSales, int TotalOrders, int PendingOrders, int TotalCustomers, int PendingCustomers, int TotalProducts,
    int LowStockProducts, IReadOnlyList<BestSellerDto> BestSellers);

public sealed record AdminCustomerDto(
    int Id, string Name, string Email, string? Phone, ApprovalStatus ApprovalStatus, bool IsActive, DateTime RegisteredAt,
    int OrderCount, decimal TotalSpent);

public sealed record DailySalesDto(DateOnly Date, int Orders, decimal Sales);

public sealed record SalesReportDto(
    DateOnly From, DateOnly To, int TotalOrders, int DeliveredOrders, int CancelledOrders, decimal DeliveredSales,
    IReadOnlyList<DailySalesDto> Daily, IReadOnlyList<BestSellerDto> TopProducts);

/// <summary>
/// Business Admin APIs. Every query is scoped to <see cref="TenantContext.BusinessId"/>,
/// which comes from the signed-in admin's account, so Admin A can never read or change Business B's data.
/// </summary>
public static class AdminEndpoints
{
    public const int LowStockThreshold = 5;

    public static void MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        // Profile endpoints work while the business is still pending, so the admin can see its status.
        var profile = app.MapGroup("/api/admin").WithTags("Business Admin")
            .RequireAuthorization(Policies.BusinessAdmin).RequireBusiness(requireActive: false);

        profile.MapGet("/business", (TenantContext tenant, AppDbContext db) => GetMyBusinessAsync(db, tenant.BusinessId));

        profile.MapPut("/business", async (UpdateBusinessRequest req, TenantContext tenant, AppDbContext db, AuditService audit, ClaimsPrincipal user) =>
        {
            var business = tenant.Business!;
            if (business.Status is BusinessStatus.Suspended)
                return Problems.Forbidden("A suspended business cannot be edited.");
            if (req.BusinessCategoryId is { } catId && !await db.BusinessCategories.AnyAsync(c => c.Id == catId))
                return Problems.BadRequest("Business category was not found.");

            business.Name = req.Name.Trim();
            business.Description = req.Description;
            business.Phone = req.Phone;
            business.Address = req.Address;
            business.BusinessCategoryId = req.BusinessCategoryId;
            audit.Log(user.UserId(), "business.updated", null, business.Id);
            await db.SaveChangesAsync();
            return await GetMyBusinessAsync(db, business.Id);
        }).Validate<UpdateBusinessRequest>();

        var g = app.MapGroup("/api/admin").WithTags("Business Admin")
            .RequireAuthorization(Policies.BusinessAdmin).RequireBusiness(requireActive: true);

        g.MapGet("/dashboard", async (TenantContext tenant, AppDbContext db) =>
        {
            var bid = tenant.BusinessId;
            var orders = db.Orders.Where(o => o.BusinessId == bid);
            var deliveredTotals = await orders.Where(o => o.Status == OrderStatus.Delivered).Select(o => o.Total).ToListAsync();

            return new AdminDashboardDto(
                TotalSales: deliveredTotals.Sum(),
                TotalOrders: await orders.CountAsync(),
                PendingOrders: await orders.CountAsync(o => o.Status == OrderStatus.Pending),
                TotalCustomers: await db.Users.CountAsync(u => u.Role == UserRole.Customer && u.ApprovalStatus == ApprovalStatus.Approved),
                PendingCustomers: await db.Users.CountAsync(u => u.Role == UserRole.Customer && u.ApprovalStatus == ApprovalStatus.Pending),
                TotalProducts: await db.Products.CountAsync(p => p.BusinessId == bid && p.IsActive),
                LowStockProducts: await db.Products.CountAsync(p => p.BusinessId == bid && p.IsActive && p.Stock <= LowStockThreshold),
                BestSellers: await BestSellersAsync(db, bid, null, null, 5));
        });

        // Categories
        g.MapGet("/categories", async (TenantContext tenant, AppDbContext db) =>
            await db.Categories.Where(c => c.BusinessId == tenant.BusinessId).OrderBy(c => c.Name)
                .Select(c => new CategoryDto(c.Id, c.Name)).ToListAsync());

        g.MapPost("/categories", async (CategoryRequest req, TenantContext tenant, AppDbContext db) =>
        {
            var name = req.Name.Trim();
            if (await db.Categories.AnyAsync(c => c.BusinessId == tenant.BusinessId && c.Name == name))
                return Problems.Conflict("A category with this name already exists.");
            var category = new Category { BusinessId = tenant.BusinessId, Name = name };
            db.Categories.Add(category);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/categories/{category.Id}", new CategoryDto(category.Id, category.Name));
        }).Validate<CategoryRequest>();

        g.MapPut("/categories/{id:int}", async (int id, CategoryRequest req, TenantContext tenant, AppDbContext db) =>
        {
            var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id && c.BusinessId == tenant.BusinessId);
            if (category is null) return Problems.NotFound("Category");
            var name = req.Name.Trim();
            if (await db.Categories.AnyAsync(c => c.BusinessId == tenant.BusinessId && c.Name == name && c.Id != id))
                return Problems.Conflict("A category with this name already exists.");
            category.Name = name;
            await db.SaveChangesAsync();
            return Results.Ok(new CategoryDto(category.Id, category.Name));
        }).Validate<CategoryRequest>();

        g.MapDelete("/categories/{id:int}", async (int id, TenantContext tenant, AppDbContext db) =>
        {
            var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id && c.BusinessId == tenant.BusinessId);
            if (category is null) return Problems.NotFound("Category");
            await db.Products.Where(p => p.CategoryId == id && p.BusinessId == tenant.BusinessId)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.CategoryId, (int?)null));
            db.Categories.Remove(category);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // Products
        g.MapGet("/products", async (TenantContext tenant, AppDbContext db, string? search, int? categoryId, bool? lowStock) =>
        {
            var q = db.Products.Where(p => p.BusinessId == tenant.BusinessId);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                q = q.Where(p => p.Name.ToLower().Contains(term));
            }
            if (categoryId is not null) q = q.Where(p => p.CategoryId == categoryId);
            if (lowStock == true) q = q.Where(p => p.IsActive && p.Stock <= LowStockThreshold);
            return await q.OrderBy(p => p.Name).Select(ToAdminProduct).ToListAsync();
        });

        g.MapGet("/products/{id:int}", async (int id, TenantContext tenant, AppDbContext db) =>
            await db.Products.Where(p => p.Id == id && p.BusinessId == tenant.BusinessId).Select(ToAdminProduct).FirstOrDefaultAsync()
                is { } product ? Results.Ok(product) : Problems.NotFound("Product"));

        g.MapPost("/products", async (ProductRequest req, TenantContext tenant, AppDbContext db, AuditService audit, ClaimsPrincipal user) =>
        {
            if (!await CategoryBelongsAsync(db, req.CategoryId, tenant.BusinessId))
                return Problems.BadRequest("Category was not found in your business.");

            var product = new Product { BusinessId = tenant.BusinessId, Name = req.Name.Trim() };
            Apply(product, req);
            db.Products.Add(product);
            audit.Log(user.UserId(), "product.created", product.Name, tenant.BusinessId);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/products/{product.Id}",
                await db.Products.Where(p => p.Id == product.Id).Select(ToAdminProduct).FirstAsync());
        }).Validate<ProductRequest>();

        g.MapPut("/products/{id:int}", async (int id, ProductRequest req, TenantContext tenant, AppDbContext db, AuditService audit, ClaimsPrincipal user) =>
        {
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.BusinessId == tenant.BusinessId);
            if (product is null) return Problems.NotFound("Product");
            if (!await CategoryBelongsAsync(db, req.CategoryId, tenant.BusinessId))
                return Problems.BadRequest("Category was not found in your business.");

            Apply(product, req);
            audit.Log(user.UserId(), "product.updated", product.Name, tenant.BusinessId);
            await db.SaveChangesAsync();
            return Results.Ok(await db.Products.Where(p => p.Id == id).Select(ToAdminProduct).FirstAsync());
        }).Validate<ProductRequest>();

        g.MapPatch("/products/{id:int}/stock", async (int id, StockRequest req, TenantContext tenant, AppDbContext db, AuditService audit, ClaimsPrincipal user) =>
        {
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.BusinessId == tenant.BusinessId);
            if (product is null) return Problems.NotFound("Product");
            audit.Log(user.UserId(), "product.stock", $"{product.Name}: {product.Stock} -> {req.Stock}", tenant.BusinessId);
            product.Stock = req.Stock;
            await db.SaveChangesAsync();
            return Results.Ok(await db.Products.Where(p => p.Id == id).Select(ToAdminProduct).FirstAsync());
        }).Validate<StockRequest>();

        // Products that appear in orders are kept (and hidden) so order history stays intact.
        g.MapDelete("/products/{id:int}", async (int id, TenantContext tenant, AppDbContext db, ImageStorage images, AuditService audit, ClaimsPrincipal user) =>
        {
            var product = await db.Products.Include(p => p.Images)
                .FirstOrDefaultAsync(p => p.Id == id && p.BusinessId == tenant.BusinessId);
            if (product is null) return Problems.NotFound("Product");

            audit.Log(user.UserId(), "product.deleted", product.Name, tenant.BusinessId);
            await db.CartItems.Where(i => i.ProductId == id).ExecuteDeleteAsync();
            if (await db.OrderItems.AnyAsync(i => i.ProductId == id))
            {
                product.IsActive = false;
            }
            else
            {
                foreach (var image in product.Images) images.Delete(image.ImageUrl);
                db.Products.Remove(product);
            }
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // Pictures and videos for a product.
        g.MapPost("/products/{id:int}/media", async (int id, IFormFile file, TenantContext tenant, AppDbContext db, ImageStorage images) =>
        {
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.BusinessId == tenant.BusinessId);
            if (product is null) return Problems.NotFound("Product");

            var (url, type, error) = await images.SaveAsync(tenant.BusinessId, file);
            if (url is null) return Problems.BadRequest(error!);

            var count = await db.ProductImages.CountAsync(i => i.ProductId == id && i.Type == type);
            var limit = type == MediaType.Video ? MaxVideos : MaxImages;
            if (count >= limit)
            {
                images.Delete(url);
                return Problems.BadRequest(type == MediaType.Video
                    ? $"A product can have at most {MaxVideos} videos."
                    : $"A product can have at most {MaxImages} pictures.");
            }

            var media = new ProductImage { ProductId = id, ImageUrl = url, Type = type };
            db.ProductImages.Add(media);
            await db.SaveChangesAsync();
            return Results.Created(url, new ProductMediaDto(media.Id, media.ImageUrl, media.Type));
        })
        .DisableAntiforgery() // Bearer-token API: no cookies, so no CSRF risk.
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(60L * 1024 * 1024));

        g.MapDelete("/products/{id:int}/media/{mediaId:int}", async (int id, int mediaId, TenantContext tenant, AppDbContext db, ImageStorage images) =>
        {
            var image = await db.ProductImages.FirstOrDefaultAsync(i =>
                i.Id == mediaId && i.ProductId == id && i.Product.BusinessId == tenant.BusinessId);
            if (image is null) return Problems.NotFound("Media");
            db.ProductImages.Remove(image);
            await db.SaveChangesAsync();
            images.Delete(image.ImageUrl);
            return Results.NoContent();
        });

        // Orders
        g.MapGet("/orders", async (TenantContext tenant, AppDbContext db, OrderStatus? status) =>
        {
            var q = db.Orders.Where(o => o.BusinessId == tenant.BusinessId);
            if (status is not null) q = q.Where(o => o.Status == status);
            return await q.OrderByDescending(o => o.CreatedAt).Select(CustomerEndpoints.ToOrderDto).ToListAsync();
        });

        g.MapGet("/orders/{id:int}", async (int id, TenantContext tenant, AppDbContext db) =>
            await db.Orders.Where(o => o.Id == id && o.BusinessId == tenant.BusinessId).Select(CustomerEndpoints.ToOrderDto).FirstOrDefaultAsync()
                is { } order ? Results.Ok(order) : Problems.NotFound("Order"));

        g.MapPatch("/orders/{id:int}", async (int id, OrderStatusRequest req, TenantContext tenant, AppDbContext db, OrderService orders, ClaimsPrincipal user) =>
        {
            var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id && o.BusinessId == tenant.BusinessId);
            if (order is null) return Problems.NotFound("Order");
            try
            {
                await orders.ChangeStatusAsync(order, req.Status!.Value, user.UserId());
            }
            catch (OrderException ex)
            {
                return Results.Problem(ex.Message, statusCode: ex.StatusCode);
            }
            return Results.Ok(await db.Orders.Where(o => o.Id == id).Select(CustomerEndpoints.ToOrderDto).FirstAsync());
        }).Validate<OrderStatusRequest>();

        // Customers: new sign-ups wait here until the admin approves them.
        g.MapGet("/customers", async (TenantContext tenant, AppDbContext db, ApprovalStatus? status) =>
        {
            var q = db.Users.Where(u => u.Role == UserRole.Customer);
            if (status is not null) q = q.Where(u => u.ApprovalStatus == status);
            return await q.OrderByDescending(u => u.CreatedAt)
                .Select(u => new AdminCustomerDto(u.Id, u.Name, u.Email, u.Phone, u.ApprovalStatus, u.IsActive, u.CreatedAt,
                    db.Orders.Count(o => o.UserId == u.Id && o.BusinessId == tenant.BusinessId),
                    db.Orders.Where(o => o.UserId == u.Id && o.BusinessId == tenant.BusinessId && o.Status == OrderStatus.Delivered)
                        .Sum(o => (decimal?)o.Total) ?? 0))
                .ToListAsync();
        });

        g.MapPost("/customers/{id:int}/approve", (int id, AppDbContext db, AuditService audit, TokenService tokens, ClaimsPrincipal user) =>
            SetApprovalAsync(id, ApprovalStatus.Approved, db, audit, tokens, user));

        g.MapPost("/customers/{id:int}/reject", (int id, AppDbContext db, AuditService audit, TokenService tokens, ClaimsPrincipal user) =>
            SetApprovalAsync(id, ApprovalStatus.Rejected, db, audit, tokens, user));

        g.MapPatch("/customers/{id:int}/status", async (int id, CustomerStatusRequest req, AppDbContext db, AuditService audit, TokenService tokens, ClaimsPrincipal user) =>
        {
            var customer = await db.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == UserRole.Customer);
            if (customer is null) return Problems.NotFound("Customer");
            customer.IsActive = req.IsActive!.Value;
            if (!customer.IsActive) await tokens.RevokeAllAsync(customer.Id);
            audit.Log(user.UserId(), customer.IsActive ? "customer.activated" : "customer.suspended", customer.Email);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Validate<CustomerStatusRequest>();

        g.MapGet("/reports/sales", async (TenantContext tenant, AppDbContext db, DateOnly? from, DateOnly? to) =>
        {
            var end = to ?? DateOnly.FromDateTime(DateTime.UtcNow);
            var start = from ?? end.AddDays(-29);
            if (start > end) return Problems.BadRequest("'from' must be on or before 'to'.");
            if (end.DayNumber - start.DayNumber > 366) return Problems.BadRequest("The report range can be at most one year.");

            var startAt = start.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            var endAt = end.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            var rows = await db.Orders
                .Where(o => o.BusinessId == tenant.BusinessId && o.CreatedAt >= startAt && o.CreatedAt < endAt)
                .Select(o => new { o.CreatedAt, o.Status, o.Total }).ToListAsync();

            var delivered = rows.Where(r => r.Status == OrderStatus.Delivered).ToList();
            var daily = rows.GroupBy(r => DateOnly.FromDateTime(r.CreatedAt)).OrderBy(g => g.Key)
                .Select(g => new DailySalesDto(g.Key, g.Count(), g.Where(r => r.Status == OrderStatus.Delivered).Sum(r => r.Total)))
                .ToList();

            return Results.Ok(new SalesReportDto(start, end, rows.Count, delivered.Count,
                rows.Count(r => r.Status == OrderStatus.Cancelled), delivered.Sum(r => r.Total), daily,
                await BestSellersAsync(db, tenant.BusinessId, startAt, endAt, 10)));
        });
    }

    private static readonly System.Linq.Expressions.Expression<Func<Product, AdminProductDto>> ToAdminProduct = p =>
        new AdminProductDto(p.Id, p.Name, p.Description, p.Price, p.Stock, p.IsActive, p.CategoryId,
            p.Category != null ? p.Category.Name : null,
            p.Brand, p.Sizes, p.Colors, p.Material,
            p.Images.OrderBy(i => i.Id).Select(i => new ProductMediaDto(i.Id, i.ImageUrl, i.Type)).ToList(), p.CreatedAt);

    private const int MaxImages = 8;
    private const int MaxVideos = 3;

    private static void Apply(Product product, ProductRequest req)
    {
        product.Name = req.Name.Trim();
        product.Description = req.Description;
        product.Price = req.Price;
        product.Stock = req.Stock;
        product.CategoryId = req.CategoryId;
        product.Brand = Clean(req.Brand);
        product.Sizes = Clean(req.Sizes);
        product.Colors = Clean(req.Colors);
        product.Material = Clean(req.Material);
        product.IsActive = req.IsActive;
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static async Task<IResult> SetApprovalAsync(int id, ApprovalStatus status, AppDbContext db, AuditService audit, TokenService tokens, ClaimsPrincipal user)
    {
        var customer = await db.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == UserRole.Customer);
        if (customer is null) return Problems.NotFound("Customer");
        customer.ApprovalStatus = status;
        if (status == ApprovalStatus.Rejected) await tokens.RevokeAllAsync(customer.Id);
        audit.Log(user.UserId(), status == ApprovalStatus.Approved ? "customer.approved" : "customer.rejected", customer.Email);
        await db.SaveChangesAsync();
        return Results.NoContent();
    }

    private static async Task<bool> CategoryBelongsAsync(AppDbContext db, int? categoryId, int businessId) =>
        categoryId is null || await db.Categories.AnyAsync(c => c.Id == categoryId && c.BusinessId == businessId);

    private static async Task<IResult> GetMyBusinessAsync(AppDbContext db, int businessId) =>
        Results.Ok(await db.Businesses.Where(b => b.Id == businessId)
            .Select(b => new MyBusinessDto(b.Id, b.Name, b.Description, b.Phone, b.Address, b.LogoUrl, b.BusinessCategoryId,
                b.BusinessCategory != null ? b.BusinessCategory.Name : null, b.Status, b.StatusReason, b.CreatedAt))
            .FirstAsync());

    private static async Task<List<BestSellerDto>> BestSellersAsync(AppDbContext db, int businessId, DateTime? from, DateTime? to, int take)
    {
        var q = db.OrderItems.Where(i => i.Order.BusinessId == businessId && i.Order.Status != OrderStatus.Cancelled);
        if (from is not null) q = q.Where(i => i.Order.CreatedAt >= from);
        if (to is not null) q = q.Where(i => i.Order.CreatedAt < to);
        var rows = await q.GroupBy(i => i.ProductId)
            .Select(g => new { ProductId = g.Key, QuantitySold = g.Sum(i => i.Quantity), ProductName = g.Max(i => i.ProductName) })
            .OrderByDescending(x => x.QuantitySold).Take(take).ToListAsync();
        return rows.Select(x => new BestSellerDto(x.ProductId, x.ProductName ?? "", x.QuantitySold)).ToList();
    }
}
