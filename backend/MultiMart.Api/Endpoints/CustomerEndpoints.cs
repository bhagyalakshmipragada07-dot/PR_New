using System.ComponentModel.DataAnnotations;
using System.Linq.Expressions;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;
using MultiMart.Api.Services;

namespace MultiMart.Api.Endpoints;

public sealed class AddressRequest
{
    [Required, StringLength(50)] public string Label { get; init; } = "Home";
    [Required, StringLength(300, MinimumLength = 3)] public string Line1 { get; init; } = "";
    [StringLength(100)] public string? City { get; init; }
    [StringLength(20)] public string? PostalCode { get; init; }
    [Phone, StringLength(30)] public string? Phone { get; init; }
}

public sealed record AddressDto(int Id, string Label, string Line1, string? City, string? PostalCode, string? Phone);

public sealed class AddToCartRequest
{
    [Range(1, int.MaxValue)] public int ProductId { get; init; }
    [Range(1, 999)] public int Quantity { get; init; } = 1;
}

public sealed class UpdateCartItemRequest
{
    [Range(0, 999)] public int Quantity { get; init; }
}

public sealed record CartItemDto(int Id, int ProductId, string ProductName, string? ImageUrl, decimal Price, int Quantity, int Stock, decimal LineTotal);

public sealed record CartDto(int Id, int BusinessId, string BusinessName, IReadOnlyList<CartItemDto> Items, decimal Subtotal);

public sealed class PlaceOrderRequest
{
    [Range(1, int.MaxValue)] public int BusinessId { get; init; }
    [Range(1, int.MaxValue)] public int AddressId { get; init; }
    public PaymentMethod PaymentMethod { get; init; } = PaymentMethod.CashOnDelivery;
}

public sealed record OrderItemDto(int ProductId, string ProductName, decimal Price, int Quantity, decimal LineTotal);

public sealed record OrderCustomerDto(int Id, string Name, string Email, string? Phone);

public sealed record OrderDto(
    int Id, int BusinessId, string BusinessName, decimal Total, OrderStatus Status,
    PaymentMethod? PaymentMethod, PaymentStatus? PaymentStatus, string DeliveryAddress,
    DateTime CreatedAt, DateTime UpdatedAt, IReadOnlyList<OrderItemDto> Items, OrderCustomerDto Customer);

public sealed class ReviewRequest
{
    [Range(1, 5)] public int Rating { get; init; }
    [StringLength(1000)] public string? Comment { get; init; }
}

public static class CustomerEndpoints
{
    public static readonly Expression<Func<Order, OrderDto>> ToOrderDto = o => new OrderDto(
        o.Id, o.BusinessId, o.Business.Name, o.Total, o.Status,
        o.Payment != null ? o.Payment.Method : null, o.Payment != null ? o.Payment.Status : null,
        o.DeliveryAddress, o.CreatedAt, o.UpdatedAt,
        o.Items.Select(i => new OrderItemDto(i.ProductId, i.ProductName, i.Price, i.Quantity, i.Price * i.Quantity)).ToList(),
        new OrderCustomerDto(o.User.Id, o.User.Name, o.User.Email, o.User.Phone));

    public static void MapCustomerEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api").WithTags("Customer").RequireAuthorization(Policies.Customer).RequireApprovedCustomer();

        // Addresses
        g.MapGet("/addresses", async (ClaimsPrincipal user, AppDbContext db) =>
            await db.Addresses.Where(a => a.UserId == user.UserId()).OrderBy(a => a.Id)
                .Select(a => new AddressDto(a.Id, a.Label, a.Line1, a.City, a.PostalCode, a.Phone)).ToListAsync());

        g.MapPost("/addresses", async (AddressRequest req, ClaimsPrincipal user, AppDbContext db) =>
        {
            var address = new Address
            {
                UserId = user.UserId(), Label = req.Label, Line1 = req.Line1, City = req.City,
                PostalCode = req.PostalCode, Phone = req.Phone,
            };
            db.Addresses.Add(address);
            await db.SaveChangesAsync();
            return Results.Created($"/api/addresses/{address.Id}",
                new AddressDto(address.Id, address.Label, address.Line1, address.City, address.PostalCode, address.Phone));
        }).Validate<AddressRequest>();

        g.MapDelete("/addresses/{id:int}", async (int id, ClaimsPrincipal user, AppDbContext db) =>
        {
            var deleted = await db.Addresses.Where(a => a.Id == id && a.UserId == user.UserId()).ExecuteDeleteAsync();
            return deleted == 0 ? Problems.NotFound("Address") : Results.NoContent();
        });

        // Cart: one cart per business, so each checkout creates one order for one business.
        g.MapGet("/cart", async (ClaimsPrincipal user, AppDbContext db) => await GetCartsAsync(db, user.UserId()));

        g.MapPost("/cart/items", async (AddToCartRequest req, ClaimsPrincipal user, AppDbContext db) =>
        {
            var userId = user.UserId();
            var product = await db.Products.FirstOrDefaultAsync(p =>
                p.Id == req.ProductId && p.IsActive && p.Business.Status == BusinessStatus.Active);
            if (product is null) return Problems.NotFound("Product");

            var cart = await db.Carts.Include(c => c.Items)
                .FirstOrDefaultAsync(c => c.UserId == userId && c.BusinessId == product.BusinessId);
            if (cart is null)
            {
                cart = new Cart { UserId = userId, BusinessId = product.BusinessId };
                db.Carts.Add(cart);
            }

            var item = cart.Items.FirstOrDefault(i => i.ProductId == product.Id);
            var newQuantity = (item?.Quantity ?? 0) + req.Quantity;
            if (newQuantity > product.Stock)
                return Problems.Conflict($"Only {product.Stock} of '{product.Name}' left in stock.");

            if (item is null) cart.Items.Add(new CartItem { ProductId = product.Id, Quantity = newQuantity });
            else item.Quantity = newQuantity;

            await db.SaveChangesAsync();
            return Results.Ok(await GetCartsAsync(db, userId));
        }).Validate<AddToCartRequest>();

        g.MapPut("/cart/items/{id:int}", async (int id, UpdateCartItemRequest req, ClaimsPrincipal user, AppDbContext db) =>
        {
            var userId = user.UserId();
            var item = await db.CartItems.Include(i => i.Product).Include(i => i.Cart).ThenInclude(c => c.Items)
                .FirstOrDefaultAsync(i => i.Id == id && i.Cart.UserId == userId);
            if (item is null) return Problems.NotFound("Cart item");

            if (req.Quantity == 0) RemoveItem(db, item);
            else if (req.Quantity > item.Product.Stock)
                return Problems.Conflict($"Only {item.Product.Stock} of '{item.Product.Name}' left in stock.");
            else item.Quantity = req.Quantity;

            await db.SaveChangesAsync();
            return Results.Ok(await GetCartsAsync(db, userId));
        }).Validate<UpdateCartItemRequest>();

        g.MapDelete("/cart/items/{id:int}", async (int id, ClaimsPrincipal user, AppDbContext db) =>
        {
            var userId = user.UserId();
            var item = await db.CartItems.Include(i => i.Cart).ThenInclude(c => c.Items)
                .FirstOrDefaultAsync(i => i.Id == id && i.Cart.UserId == userId);
            if (item is null) return Problems.NotFound("Cart item");
            RemoveItem(db, item);
            await db.SaveChangesAsync();
            return Results.Ok(await GetCartsAsync(db, userId));
        });

        // Orders
        g.MapPost("/orders", async (PlaceOrderRequest req, ClaimsPrincipal user, OrderService orders, AppDbContext db) =>
        {
            try
            {
                var order = await orders.PlaceOrderAsync(user.UserId(), req.BusinessId, req.AddressId);
                var dto = await db.Orders.Where(o => o.Id == order.Id).Select(ToOrderDto).FirstAsync();
                return Results.Created($"/api/orders/{order.Id}", dto);
            }
            catch (OrderException ex)
            {
                return Results.Problem(ex.Message, statusCode: ex.StatusCode);
            }
        }).Validate<PlaceOrderRequest>();

        g.MapGet("/orders", async (ClaimsPrincipal user, AppDbContext db) =>
            await db.Orders.Where(o => o.UserId == user.UserId()).OrderByDescending(o => o.CreatedAt)
                .Select(ToOrderDto).ToListAsync());

        g.MapGet("/orders/{id:int}", async (int id, ClaimsPrincipal user, AppDbContext db) =>
            await db.Orders.Where(o => o.Id == id && o.UserId == user.UserId()).Select(ToOrderDto).FirstOrDefaultAsync()
                is { } order ? Results.Ok(order) : Problems.NotFound("Order"));

        g.MapPost("/orders/{id:int}/cancel", async (int id, ClaimsPrincipal user, AppDbContext db, OrderService orders) =>
        {
            var userId = user.UserId();
            var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id && o.UserId == userId);
            if (order is null) return Problems.NotFound("Order");
            if (order.Status != OrderStatus.Pending)
                return Problems.BadRequest("Only pending orders can be cancelled. Please contact the business.");

            await orders.ChangeStatusAsync(order, OrderStatus.Cancelled, userId);
            return Results.Ok(await db.Orders.Where(o => o.Id == id).Select(ToOrderDto).FirstAsync());
        });

        // Reviews: only for products the customer has received.
        g.MapPost("/products/{id:int}/reviews", async (int id, ReviewRequest req, ClaimsPrincipal user, AppDbContext db) =>
        {
            var userId = user.UserId();
            var purchased = await db.OrderItems.AnyAsync(i =>
                i.ProductId == id && i.Order.UserId == userId && i.Order.Status == OrderStatus.Delivered);
            if (!purchased) return Problems.Forbidden("You can review a product after it has been delivered to you.");

            var review = await db.Reviews.FirstOrDefaultAsync(r => r.UserId == userId && r.ProductId == id);
            if (review is null)
            {
                review = new Review { UserId = userId, ProductId = id };
                db.Reviews.Add(review);
            }
            review.Rating = req.Rating;
            review.Comment = req.Comment;
            review.CreatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
            return Results.Ok(new { review.Id, review.Rating, review.Comment });
        }).Validate<ReviewRequest>();
    }

    private static void RemoveItem(AppDbContext db, CartItem item)
    {
        db.CartItems.Remove(item);
        if (item.Cart.Items.Count <= 1) db.Carts.Remove(item.Cart);
    }

    private static async Task<List<CartDto>> GetCartsAsync(AppDbContext db, int userId)
    {
        var carts = await db.Carts.Where(c => c.UserId == userId).OrderBy(c => c.Id)
            .Select(c => new
            {
                c.Id, c.BusinessId, BusinessName = c.Business.Name,
                Items = c.Items.OrderBy(i => i.Id).Select(i => new
                {
                    i.Id, i.ProductId, i.Product.Name, i.Product.Price, i.Quantity, i.Product.Stock,
                    ImageUrl = i.Product.Images.Where(im => im.Type == MediaType.Image).OrderBy(im => im.Id)
                        .Select(im => im.ImageUrl).FirstOrDefault(),
                }).ToList(),
            }).ToListAsync();

        return carts.Select(c =>
        {
            var items = c.Items.Select(i => new CartItemDto(i.Id, i.ProductId, i.Name, i.ImageUrl, i.Price, i.Quantity, i.Stock,
                i.Price * i.Quantity)).ToList();
            return new CartDto(c.Id, c.BusinessId, c.BusinessName, items, items.Sum(i => i.LineTotal));
        }).ToList();
    }
}
