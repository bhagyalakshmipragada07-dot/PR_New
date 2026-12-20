using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Domain;

namespace MultiMart.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<BusinessCategory> BusinessCategories => Set<BusinessCategory>();
    public DbSet<Business> Businesses => Set<Business>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductImage> ProductImages => Set<ProductImage>();
    public DbSet<Address> Addresses => Set<Address>();
    public DbSet<Cart> Carts => Set<Cart>();
    public DbSet<CartItem> CartItems => Set<CartItem>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.ToTable("users");
            e.HasIndex(u => u.Email).IsUnique();
            e.HasIndex(u => u.Username).IsUnique();
            e.HasIndex(u => new { u.Role, u.ApprovalStatus });
            e.Property(u => u.Username).HasMaxLength(60);
            e.Property(u => u.Name).HasMaxLength(120);
            e.Property(u => u.Email).HasMaxLength(200);
            e.Property(u => u.Phone).HasMaxLength(30);
            e.Property(u => u.PasswordHash).HasMaxLength(500);
        });

        b.Entity<RefreshToken>(e =>
        {
            e.ToTable("refresh_tokens");
            e.HasIndex(t => t.TokenHash).IsUnique();
            e.Property(t => t.TokenHash).HasMaxLength(100);
        });

        b.Entity<BusinessCategory>(e =>
        {
            e.ToTable("business_categories");
            e.Property(c => c.Name).HasMaxLength(100);
            e.HasIndex(c => c.Name).IsUnique();
        });

        b.Entity<Business>(e =>
        {
            e.ToTable("businesses");
            e.Property(x => x.Name).HasMaxLength(150);
            e.Property(x => x.Description).HasMaxLength(1000);
            e.Property(x => x.Phone).HasMaxLength(30);
            e.Property(x => x.Address).HasMaxLength(300);
            e.Property(x => x.LogoUrl).HasMaxLength(500);
            e.Property(x => x.StatusReason).HasMaxLength(500);
            // One admin account owns exactly one business.
            e.HasOne(x => x.Owner).WithOne(u => u.Business).HasForeignKey<Business>(x => x.OwnerId)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => x.Status);
        });

        b.Entity<Category>(e =>
        {
            e.ToTable("categories");
            e.Property(c => c.Name).HasMaxLength(100);
            e.HasIndex(c => new { c.BusinessId, c.Name }).IsUnique();
        });

        b.Entity<Product>(e =>
        {
            e.ToTable("products");
            e.Property(p => p.Name).HasMaxLength(200);
            e.Property(p => p.Description).HasMaxLength(2000);
            e.Property(p => p.Price).HasPrecision(12, 2);
            e.Property(p => p.Brand).HasMaxLength(100);
            e.Property(p => p.Sizes).HasMaxLength(200);
            e.Property(p => p.Colors).HasMaxLength(200);
            e.Property(p => p.Material).HasMaxLength(100);
            e.HasIndex(p => new { p.BusinessId, p.IsActive });
            e.HasOne(p => p.Category).WithMany().HasForeignKey(p => p.CategoryId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<ProductImage>(e =>
        {
            e.ToTable("product_images");
            e.Property(i => i.ImageUrl).HasMaxLength(500);
        });

        b.Entity<Address>(e =>
        {
            e.ToTable("addresses");
            e.Property(a => a.Label).HasMaxLength(50);
            e.Property(a => a.Line1).HasMaxLength(300);
            e.Property(a => a.City).HasMaxLength(100);
            e.Property(a => a.PostalCode).HasMaxLength(20);
            e.Property(a => a.Phone).HasMaxLength(30);
        });

        b.Entity<Cart>(e =>
        {
            e.ToTable("carts");
            e.HasIndex(c => new { c.UserId, c.BusinessId }).IsUnique();
        });

        b.Entity<CartItem>(e =>
        {
            e.ToTable("cart_items");
            e.HasIndex(i => new { i.CartId, i.ProductId }).IsUnique();
        });

        b.Entity<Order>(e =>
        {
            e.ToTable("orders");
            e.Property(o => o.Total).HasPrecision(12, 2);
            e.Property(o => o.DeliveryAddress).HasMaxLength(500);
            e.HasIndex(o => new { o.BusinessId, o.Status });
            e.HasIndex(o => o.UserId);
            e.HasOne(o => o.User).WithMany().HasForeignKey(o => o.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(o => o.Business).WithMany().HasForeignKey(o => o.BusinessId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<OrderItem>(e =>
        {
            e.ToTable("order_items");
            e.Property(i => i.Price).HasPrecision(12, 2);
            e.Property(i => i.ProductName).HasMaxLength(200);
            e.HasOne(i => i.Product).WithMany().HasForeignKey(i => i.ProductId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Payment>(e =>
        {
            e.ToTable("payments");
            e.Property(p => p.Amount).HasPrecision(12, 2);
            e.HasOne(p => p.Order).WithOne(o => o.Payment).HasForeignKey<Payment>(p => p.OrderId);
        });

        b.Entity<Review>(e =>
        {
            e.ToTable("reviews");
            e.Property(r => r.Comment).HasMaxLength(1000);
            e.HasIndex(r => new { r.UserId, r.ProductId }).IsUnique();
        });

        b.Entity<AuditLog>(e =>
        {
            e.ToTable("audit_logs");
            e.Property(a => a.Action).HasMaxLength(100);
            e.Property(a => a.Details).HasMaxLength(1000);
            e.HasIndex(a => a.CreatedAt);
        });
    }
}
