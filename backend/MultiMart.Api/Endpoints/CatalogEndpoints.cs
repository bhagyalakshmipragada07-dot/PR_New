using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;

namespace MultiMart.Api.Endpoints;

public sealed record BusinessSummaryDto(
    int Id, string Name, string? Description, string? LogoUrl, string? Category, string? Address, string? Phone);

public sealed record CategoryDto(int Id, string Name);

public sealed record ProductSummaryDto(
    int Id, int BusinessId, string BusinessName, string Name, decimal Price, int Stock,
    int? CategoryId, string? CategoryName, string? ImageUrl, bool HasVideo, string? Brand, double? Rating, int ReviewCount);

public sealed record ProductMediaDto(int Id, string Url, MediaType Type);

public sealed record ReviewDto(int Id, string UserName, int Rating, string? Comment, DateTime CreatedAt);

public sealed record ProductDetailDto(
    int Id, int BusinessId, string BusinessName, string Name, string? Description, decimal Price, int Stock,
    int? CategoryId, string? CategoryName, string? Brand, string? Sizes, string? Colors, string? Material,
    IReadOnlyList<ProductMediaDto> Media, double? Rating, int ReviewCount, IReadOnlyList<ReviewDto> Reviews);

/// <summary>
/// Store information is public (shown on the login screen). Products and categories are visible
/// only to signed-in customers whom the admin has approved, and to the admin.
/// </summary>
public static class CatalogEndpoints
{
    public static void MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/store", async (AppDbContext db) =>
            await db.Businesses.Where(b => b.Status == BusinessStatus.Active).OrderBy(b => b.Id).Select(ToSummary).FirstOrDefaultAsync()
                is { } store ? Results.Ok(store) : Problems.NotFound("Store"))
            .WithTags("Catalog").AllowAnonymous();

        var g = app.MapGroup("/api").WithTags("Catalog").RequireAuthorization().RequireApprovedCustomer();

        g.MapGet("/categories", async (AppDbContext db) =>
            await db.Categories.Where(c => c.Business.Status == BusinessStatus.Active)
                .OrderBy(c => c.Name).Select(c => new CategoryDto(c.Id, c.Name)).ToListAsync());

        g.MapGet("/products", async (AppDbContext db, int? categoryId, string? search, int? page, int? pageSize) =>
        {
            var (p, size) = Paging.Normalize(page, pageSize);
            var q = VisibleProducts(db);
            if (categoryId is not null) q = q.Where(x => x.CategoryId == categoryId);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                q = q.Where(x => x.Name.ToLower().Contains(term)
                    || (x.Description != null && x.Description.ToLower().Contains(term))
                    || (x.Brand != null && x.Brand.ToLower().Contains(term)));
            }

            var total = await q.CountAsync();
            var items = await q.OrderBy(x => x.Name).ThenBy(x => x.Id).Skip((p - 1) * size).Take(size)
                .Select(x => new ProductSummaryDto(x.Id, x.BusinessId, x.Business.Name, x.Name, x.Price, x.Stock,
                    x.CategoryId, x.Category != null ? x.Category.Name : null,
                    x.Images.Where(i => i.Type == MediaType.Image).OrderBy(i => i.Id).Select(i => i.ImageUrl).FirstOrDefault(),
                    x.Images.Any(i => i.Type == MediaType.Video), x.Brand,
                    x.Reviews.Average(r => (double?)r.Rating), x.Reviews.Count))
                .ToListAsync();
            return new PagedResult<ProductSummaryDto>(items, total, p, size);
        });

        g.MapGet("/products/{id:int}", async (int id, AppDbContext db) =>
        {
            var product = await VisibleProducts(db).Where(x => x.Id == id)
                .Select(x => new ProductDetailDto(x.Id, x.BusinessId, x.Business.Name, x.Name, x.Description, x.Price, x.Stock,
                    x.CategoryId, x.Category != null ? x.Category.Name : null, x.Brand, x.Sizes, x.Colors, x.Material,
                    x.Images.OrderBy(i => i.Type).ThenBy(i => i.Id).Select(i => new ProductMediaDto(i.Id, i.ImageUrl, i.Type)).ToList(),
                    x.Reviews.Average(r => (double?)r.Rating), x.Reviews.Count, new List<ReviewDto>()))
                .FirstOrDefaultAsync();
            if (product is null) return Problems.NotFound("Product");

            // Latest reviews are loaded separately: a nested Take() needs SQL APPLY, which SQLite lacks.
            var reviews = await db.Reviews.Where(r => r.ProductId == id)
                .OrderByDescending(r => r.CreatedAt).Take(20)
                .Select(r => new ReviewDto(r.Id, r.User.Name, r.Rating, r.Comment, r.CreatedAt)).ToListAsync();
            return Results.Ok(product with { Reviews = reviews });
        });
    }

    private static IQueryable<Product> VisibleProducts(AppDbContext db) =>
        db.Products.Where(p => p.IsActive && p.Business.Status == BusinessStatus.Active);

    private static readonly System.Linq.Expressions.Expression<Func<Business, BusinessSummaryDto>> ToSummary = b =>
        new BusinessSummaryDto(b.Id, b.Name, b.Description, b.LogoUrl,
            b.BusinessCategory != null ? b.BusinessCategory.Name : null, b.Address, b.Phone);
}
