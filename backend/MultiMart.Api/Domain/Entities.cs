namespace MultiMart.Api.Domain;

/// <summary>The clothing store has one admin account (BusinessAdmin) and any number of customers.</summary>
public enum UserRole
{
    BusinessAdmin = 2,
    Customer = 3,
}

/// <summary>New customers must be approved by the store admin before they can see products or order.</summary>
public enum ApprovalStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
}

public enum MediaType
{
    Image = 0,
    Video = 1,
}

public enum BusinessStatus
{
    Pending = 0,
    Active = 1,
    Rejected = 2,
    Suspended = 3,
}

public enum OrderStatus
{
    Pending = 0,
    Confirmed = 1,
    Processing = 2,
    Shipped = 3,
    Delivered = 4,
    Cancelled = 5,
}

public enum PaymentMethod
{
    CashOnDelivery = 0,
}

public enum PaymentStatus
{
    Pending = 0,
    Paid = 1,
    Refunded = 2,
    Failed = 3,
}

/// <summary>Marker for records owned by a single business (tenant). Every query on these must filter by BusinessId.</summary>
public interface IBusinessOwned
{
    int BusinessId { get; }
}

public class User
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Email { get; set; }
    /// <summary>Optional sign-in name (used by the store admin). Stored lower-case.</summary>
    public string? Username { get; set; }
    public string? Phone { get; set; }
    public string PasswordHash { get; set; } = "";
    public UserRole Role { get; set; }
    public bool IsActive { get; set; } = true;
    public ApprovalStatus ApprovalStatus { get; set; } = ApprovalStatus.Approved;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Business? Business { get; set; }
    public List<Address> Addresses { get; set; } = [];
}

public class RefreshToken
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    /// <summary>SHA-256 hash of the token; the raw token is only ever held by the client.</summary>
    public required string TokenHash { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class BusinessCategory
{
    public int Id { get; set; }
    public required string Name { get; set; }
}

public class Business
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public string? Description { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? LogoUrl { get; set; }
    public int OwnerId { get; set; }
    public User Owner { get; set; } = null!;
    public int? BusinessCategoryId { get; set; }
    public BusinessCategory? BusinessCategory { get; set; }
    public BusinessStatus Status { get; set; } = BusinessStatus.Pending;
    public string? StatusReason { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Category : IBusinessOwned
{
    public int Id { get; set; }
    public int BusinessId { get; set; }
    public Business Business { get; set; } = null!;
    public required string Name { get; set; }
}

public class Product : IBusinessOwned
{
    public int Id { get; set; }
    public int BusinessId { get; set; }
    public Business Business { get; set; } = null!;
    public int? CategoryId { get; set; }
    public Category? Category { get; set; }
    public required string Name { get; set; }
    public string? Description { get; set; }
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public string? Brand { get; set; }
    /// <summary>Comma-separated sizes, e.g. "S,M,L,XL".</summary>
    public string? Sizes { get; set; }
    /// <summary>Comma-separated colours, e.g. "Black,Navy".</summary>
    public string? Colors { get; set; }
    public string? Material { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Pictures and videos of the product.</summary>
    public List<ProductImage> Images { get; set; } = [];
    public List<Review> Reviews { get; set; } = [];
}

public class ProductImage
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public required string ImageUrl { get; set; }
    public MediaType Type { get; set; } = MediaType.Image;
}

public class Address
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public required string Label { get; set; }
    public required string Line1 { get; set; }
    public string? City { get; set; }
    public string? PostalCode { get; set; }
    public string? Phone { get; set; }
}

public class Cart : IBusinessOwned
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int BusinessId { get; set; }
    public Business Business { get; set; } = null!;
    public List<CartItem> Items { get; set; } = [];
}

public class CartItem
{
    public int Id { get; set; }
    public int CartId { get; set; }
    public Cart Cart { get; set; } = null!;
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public int Quantity { get; set; }
}

public class Order : IBusinessOwned
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int BusinessId { get; set; }
    public Business Business { get; set; } = null!;
    public decimal Total { get; set; }
    public OrderStatus Status { get; set; } = OrderStatus.Pending;
    /// <summary>Snapshot of the delivery address at order time, so later address edits don't change past orders.</summary>
    public required string DeliveryAddress { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public List<OrderItem> Items { get; set; } = [];
    public Payment? Payment { get; set; }
}

public class OrderItem
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public Order Order { get; set; } = null!;
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    /// <summary>Product name and unit price as they were when ordered.</summary>
    public required string ProductName { get; set; }
    public decimal Price { get; set; }
    public int Quantity { get; set; }
}

public class Payment
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public Order Order { get; set; } = null!;
    public decimal Amount { get; set; }
    public PaymentMethod Method { get; set; } = PaymentMethod.CashOnDelivery;
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Review
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class AuditLog
{
    public int Id { get; set; }
    public int? UserId { get; set; }
    public int? BusinessId { get; set; }
    public required string Action { get; set; }
    public string? Details { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
