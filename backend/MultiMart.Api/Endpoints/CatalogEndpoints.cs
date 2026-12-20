using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;

namespace MultiMart.Api.Endpoints;

public sealed record BusinessCategoryDto(int Id, string Name);

public sealed record BusinessSummaryDto(
    int Id, string Name, string? Description, string? LogoUrl, string? Category, string? Address, string? Phone);

public sealed record CategoryDto(int Id, string Name);

public sealed record ProductSummaryDto(
    int Id, int BusinessId, string BusinessName, string Name, decimal Price, int Stock,
    int? CategoryId, string? CategoryName, string? ImageUrl, double? Rating, int ReviewCount);

public sealed record ProductImageDto(int Id, string Url);

public sealed record ReviewDto(int Id, string UserName, int Rating, string? Comment, DateTime CreatedAt);

public sealed record ProductDetailDto(
    int Id, int BusinessId, string BusinessName, string Name, string? Description, decimal Price, int Stock,
    int? CategoryId, string? CategoryName, IReadOnlyList<ProductImageDto> Images, double? Rating, int ReviewCount,
    IReadOnlyList<ReviewDto> Reviews);

/// <summary>Public browsing: only active products of active (approved) businesses are visible.</summary>
public static class CatalogEndpoints
{
    public static void MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api").WithTags("Catalog").AllowAnonymous();

        g.MapGet("/business-categories", async (AppDbContext db) =>
            await db.BusinessCategories.OrderBy(c => c.Name).Select(c => new BusinessCategoryDto(c.Id, c.Name)).ToListAsync());

        g.MapGet("/businesses", async (AppDbContext db, string? search, int? categoryId) =>
        {
            var q = db.Businesses.Where(b => b.Status == BusinessStatus.Active);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                q = q.Where(b => b.Name.ToLower().Contains(term));
            }
            if (categoryId is not null) q = q.Where(b => b.BusinessCategoryId == categoryId);
            return await q.OrderBy(b => b.Name).Select(ToSummary).ToListAsync();
        });

        g.MapGet("/businesses/{id:int}", async (int id, AppDbContext db) =>
            await db.Businesses.Where(b => b.Id == id && b.Status == BusinessStatus.Active).Select(ToSummary).FirstOrDefaultAsync()
                is { } business ? Results.Ok(business) : Problems.NotFound("Business"));

        g.MapGet("/businesses/{id:int}/categories", async (int id, AppDbContext db) =>
            await db.Categories.Where(c => c.BusinessId == id && c.Business.Status == BusinessStatus.Active)
                .OrderBy(c => c.Name).Select(c => new CategoryDto(c.Id, c.Name)).ToListAsync());

        g.MapGet("/products", async (AppDbContext db, int? businessId, int? categoryId, string? search, int? page, int? pageSize) =>
        {
            var (p, size) = Paging.Normalize(page, pageSize);
            var q = VisibleProducts(db);
            if (businessId is not null) q = q.Where(x => x.BusinessId == businessId);
            if (categoryId is not null) q = q.Where(x => x.CategoryId == categoryId);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                q = q.Where(x => x.Name.ToLower().Contains(term) || (x.Description != null && x.Description.ToLower().Contains(term)));
            }

            var total = await q.CountAsync();
            var items = await q.OrderBy(x => x.Name).ThenBy(x => x.Id).Skip((p - 1) * size).Take(size)
                .Select(x => new ProductSummaryDto(x.Id, x.BusinessId, x.Business.Name, x.Name, x.Price, x.Stock,
                    x.CategoryId, x.Category != null ? x.Category.Name : null,
                    x.Images.OrderBy(i => i.Id).Select(i => i.ImageUrl).FirstOrDefault(),
                    x.Reviews.Average(r => (double?)r.Rating), x.Reviews.Count))
                .ToListAsync();
            return new PagedResult<ProductSummaryDto>(items, total, p, size);
        });

        g.MapGet("/products/{id:int}", async (int id, AppDbContext db) =>
        {
            var product = await VisibleProducts(db).Where(x => x.Id == id)
                .Select(x => new ProductDetailDto(x.Id, x.BusinessId, x.Business.Name, x.Name, x.Description, x.Price, x.Stock,
                    x.CategoryId, x.Category != null ? x.Category.Name : null,
                    x.Images.OrderBy(i => i.Id).Select(i => new ProductImageDto(i.Id, i.ImageUrl)).ToList(),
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
