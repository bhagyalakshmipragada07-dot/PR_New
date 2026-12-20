using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;

namespace MultiMart.Api.Data;

public static class DbInitializer
{
    public static readonly string[] DefaultBusinessCategories = ["Clothing", "Grocery", "Electronics", "Beauty"];

    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var config = sp.GetRequiredService<IConfiguration>();
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("DbInitializer");
        var passwords = sp.GetRequiredService<PasswordService>();

        if (db.Database.IsRelational() && db.Database.ProviderName!.Contains("Sqlite", StringComparison.OrdinalIgnoreCase))
            await db.Database.EnsureCreatedAsync();
        else
            await db.Database.MigrateAsync();

        foreach (var name in DefaultBusinessCategories)
        {
            if (!await db.BusinessCategories.AnyAsync(c => c.Name == name))
                db.BusinessCategories.Add(new BusinessCategory { Name = name });
        }
        await db.SaveChangesAsync();

        if (!await db.Users.AnyAsync(u => u.Role == UserRole.SuperAdmin))
        {
            var email = config["Seed:SuperAdminEmail"];
            var password = config["Seed:SuperAdminPassword"];
            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
            {
                logger.LogWarning("No Super Admin exists. Set Seed:SuperAdminEmail and Seed:SuperAdminPassword to create one.");
            }
            else
            {
                var admin = new User { Name = "Super Admin", Email = email.Trim().ToLowerInvariant(), Role = UserRole.SuperAdmin };
                admin.PasswordHash = passwords.Hash(admin, password);
                db.Users.Add(admin);
                await db.SaveChangesAsync();
                logger.LogInformation("Created Super Admin account {Email}.", admin.Email);
            }
        }

        if (config.GetValue<bool>("Seed:DemoData") && !await db.Businesses.AnyAsync())
            await SeedDemoDataAsync(db, passwords, logger);
    }

    /// <summary>Sample businesses, products and a customer for local development only.</summary>
    private static async Task SeedDemoDataAsync(AppDbContext db, PasswordService passwords, ILogger logger)
    {
        const string demoPassword = "Demo@12345";
        var categories = await db.BusinessCategories.ToDictionaryAsync(c => c.Name, c => c.Id);

        User NewUser(string name, string email, UserRole role)
        {
            var u = new User { Name = name, Email = email, Role = role, Phone = "9000000000" };
            u.PasswordHash = passwords.Hash(u, demoPassword);
            return u;
        }

        Business NewBusiness(string name, string desc, string category, User owner, BusinessStatus status) => new()
        {
            Name = name,
            Description = desc,
            BusinessCategoryId = categories[category],
            Owner = owner,
            Status = status,
            Phone = "9000000001",
            Address = "Main Road, Hyderabad",
        };

        var clothing = NewBusiness("Trendy Threads", "Fashion for everyone", "Clothing",
            NewUser("Clothing Admin", "clothing@demo.multimart", UserRole.BusinessAdmin), BusinessStatus.Active);
        var grocery = NewBusiness("Fresh Basket", "Daily groceries delivered", "Grocery",
            NewUser("Grocery Admin", "grocery@demo.multimart", UserRole.BusinessAdmin), BusinessStatus.Active);
        var beauty = NewBusiness("Glow Beauty", "Skincare and cosmetics", "Beauty",
            NewUser("Beauty Admin", "beauty@demo.multimart", UserRole.BusinessAdmin), BusinessStatus.Pending);
        db.Businesses.AddRange(clothing, grocery, beauty);

        var tops = new Category { Business = clothing, Name = "Tops" };
        var bottoms = new Category { Business = clothing, Name = "Bottoms" };
        var staples = new Category { Business = grocery, Name = "Staples" };
        db.Categories.AddRange(tops, bottoms, staples);

        db.Products.AddRange(
            new Product { Business = clothing, Category = tops, Name = "Cotton T-Shirt", Price = 499, Stock = 50, Description = "Soft 100% cotton tee." },
            new Product { Business = clothing, Category = bottoms, Name = "Slim Fit Jeans", Price = 1499, Stock = 25, Description = "Stretch denim, slim fit." },
            new Product { Business = grocery, Category = staples, Name = "Basmati Rice 5kg", Price = 650, Stock = 100, Description = "Long-grain aged basmati." },
            new Product { Business = grocery, Category = staples, Name = "Sugar 1kg", Price = 48, Stock = 4, Description = "Refined white sugar." });

        var customer = NewUser("Demo Customer", "customer@demo.multimart", UserRole.Customer);
        customer.Addresses.Add(new Address { Label = "Home", Line1 = "12 Park Street", City = "Hyderabad", PostalCode = "500001" });
        db.Users.Add(customer);

        await db.SaveChangesAsync();
        logger.LogInformation("Seeded demo data. Demo accounts use the password {Password}.", demoPassword);
    }
}
