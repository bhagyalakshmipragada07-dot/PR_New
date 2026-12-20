using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;

namespace MultiMart.Api.Services;

public sealed class OrderException(string message, int statusCode = StatusCodes.Status400BadRequest) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}

public sealed class OrderService(AppDbContext db, AuditService audit, TimeProvider clock)
{
    private static readonly Dictionary<OrderStatus, OrderStatus[]> AllowedTransitions = new()
    {
        [OrderStatus.Pending] = [OrderStatus.Confirmed, OrderStatus.Cancelled],
        [OrderStatus.Confirmed] = [OrderStatus.Processing, OrderStatus.Cancelled],
        [OrderStatus.Processing] = [OrderStatus.Shipped, OrderStatus.Cancelled],
        [OrderStatus.Shipped] = [OrderStatus.Delivered],
        [OrderStatus.Delivered] = [],
        [OrderStatus.Cancelled] = [],
    };

    public static IReadOnlyList<OrderStatus> NextStatuses(OrderStatus current) => AllowedTransitions[current];

    /// <summary>
    /// Turns the customer's cart for one business into an order, inside a transaction.
    /// Stock is decremented with a conditional update, so two customers can never buy the same last item.
    /// </summary>
    public async Task<Order> PlaceOrderAsync(int userId, int businessId, int addressId)
    {
        var address = await db.Addresses.FirstOrDefaultAsync(a => a.Id == addressId && a.UserId == userId)
            ?? throw new OrderException("Delivery address was not found.", StatusCodes.Status404NotFound);

        var business = await db.Businesses.FirstOrDefaultAsync(b => b.Id == businessId)
            ?? throw new OrderException("Business was not found.", StatusCodes.Status404NotFound);
        if (business.Status != BusinessStatus.Active)
            throw new OrderException("This business is not accepting orders right now.");

        var cart = await db.Carts
            .Include(c => c.Items).ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(c => c.UserId == userId && c.BusinessId == businessId);
        if (cart is null || cart.Items.Count == 0)
            throw new OrderException("Your cart for this business is empty.");

        await using var tx = await db.Database.BeginTransactionAsync();

        foreach (var item in cart.Items)
        {
            var product = item.Product;
            if (!product.IsActive || product.BusinessId != businessId)
                throw new OrderException($"'{product.Name}' is no longer available.", StatusCodes.Status409Conflict);

            var updated = await db.Products
                .Where(p => p.Id == product.Id && p.Stock >= item.Quantity)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - item.Quantity));
            if (updated == 0)
                throw new OrderException($"Not enough stock for '{product.Name}'.", StatusCodes.Status409Conflict);
        }

        var now = clock.GetUtcNow().UtcDateTime;
        var order = new Order
        {
            UserId = userId,
            BusinessId = businessId,
            DeliveryAddress = FormatAddress(address),
            CreatedAt = now,
            UpdatedAt = now,
            Items = cart.Items.Select(i => new OrderItem
            {
                ProductId = i.ProductId,
                ProductName = i.Product.Name,
                Price = i.Product.Price,
                Quantity = i.Quantity,
            }).ToList(),
        };
        order.Total = order.Items.Sum(i => i.Price * i.Quantity);
        order.Payment = new Payment { Amount = order.Total, Method = PaymentMethod.CashOnDelivery, CreatedAt = now };

        db.Orders.Add(order);
        db.CartItems.RemoveRange(cart.Items);
        db.Carts.Remove(cart);
        audit.Log(userId, "order.placed", $"Order total {order.Total}", businessId);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return order;
    }

    /// <summary>Moves an order to a new status. Cancelling puts the stock back; delivering marks a COD payment as paid.</summary>
    public async Task ChangeStatusAsync(Order order, OrderStatus newStatus, int actorUserId)
    {
        if (order.Status == newStatus) return;
        if (!AllowedTransitions[order.Status].Contains(newStatus))
            throw new OrderException($"An order cannot go from {order.Status} to {newStatus}.");

        await db.Entry(order).Collection(o => o.Items).LoadAsync();
        await db.Entry(order).Reference(o => o.Payment).LoadAsync();

        await using var tx = await db.Database.BeginTransactionAsync();

        if (newStatus == OrderStatus.Cancelled)
        {
            foreach (var item in order.Items)
            {
                await db.Products.Where(p => p.Id == item.ProductId)
                    .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock + item.Quantity));
            }
        }

        if (newStatus == OrderStatus.Delivered && order.Payment is { Method: PaymentMethod.CashOnDelivery })
            order.Payment.Status = PaymentStatus.Paid;

        audit.Log(actorUserId, "order.status", $"Order {order.Id}: {order.Status} -> {newStatus}", order.BusinessId);
        order.Status = newStatus;
        order.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    public static string FormatAddress(Address a) =>
        string.Join(", ", new[] { a.Line1, a.City, a.PostalCode, a.Phone is null ? null : $"Phone: {a.Phone}" }
            .Where(s => !string.IsNullOrWhiteSpace(s)));
}
