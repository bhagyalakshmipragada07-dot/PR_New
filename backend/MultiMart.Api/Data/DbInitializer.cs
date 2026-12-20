using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Domain;
using MultiMart.Api.Infrastructure;

namespace MultiMart.Api.Data;

public static class DbInitializer
{
    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var config = sp.GetRequiredService<IConfiguration>();
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("DbInitializer");
        var passwords = sp.GetRequiredService<PasswordService>();

        if (db.Database.ProviderName!.Contains("Sqlite", StringComparison.OrdinalIgnoreCase))
            await db.Database.EnsureCreatedAsync();
        else
            await db.Database.MigrateAsync();

        // The clothing store, its admin account and a sample catalogue are created on first start.
        if (await db.Businesses.AnyAsync())
        {
            await AddSamplePicturesAsync(db);
            return;
        }

        var username = config["Seed:StoreAdminUsername"];
        var email = config["Seed:StoreAdminEmail"];
        var password = config["Seed:StoreAdminPassword"];
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("No store exists. Set Seed:StoreAdminUsername, Seed:StoreAdminEmail and Seed:StoreAdminPassword " +
                              "(for example with dotnet user-secrets) to create the store and its admin.");
            return;
        }

        var category = await db.BusinessCategories.FirstOrDefaultAsync(c => c.Name == "Clothing")
            ?? db.BusinessCategories.Add(new BusinessCategory { Name = "Clothing" }).Entity;
        var admin = new User
        {
            Name = config["Seed:StoreAdminName"] ?? username.Trim(),
            Username = username.Trim().ToLowerInvariant(),
            Email = email.Trim().ToLowerInvariant(),
            Role = UserRole.BusinessAdmin,
            ApprovalStatus = ApprovalStatus.Approved,
        };
        admin.PasswordHash = passwords.Hash(admin, password);
        var store = new Business
        {
            Name = config["Seed:StoreName"] ?? "Trendy Threads",
            Description = "Fashion for everyone",
            BusinessCategory = category,
            Owner = admin,
            Status = BusinessStatus.Active,
            Phone = "9000000001",
            Address = "Main Road, Hyderabad",
        };
        db.Businesses.Add(store);
        await db.SaveChangesAsync();
        logger.LogInformation("Created the store and its admin account {Username}.", admin.Username);

        if (config.GetValue("Seed:SampleProducts", true))
            await SeedSampleProductsAsync(db, store.Id, logger);
        if (config.GetValue<bool>("Seed:DemoData"))
            await SeedDemoCustomersAsync(db, passwords, logger);
    }

    /// <summary>Ten sample clothes so the store is not empty on day one. The admin can edit or delete them.</summary>
    private static async Task SeedSampleProductsAsync(AppDbContext db, int storeId, ILogger logger)
    {
        var men = new Category { BusinessId = storeId, Name = "Men" };
        var women = new Category { BusinessId = storeId, Name = "Women" };
        var ethnic = new Category { BusinessId = storeId, Name = "Ethnic Wear" };
        var kids = new Category { BusinessId = storeId, Name = "Kids" };
        db.Categories.AddRange(men, women, ethnic, kids);

        Product P(Category c, string name, decimal price, int stock, string brand, string sizes, string colors, string material, string description) =>
            new() { BusinessId = storeId, Category = c, Name = name, Price = price, Stock = stock, Brand = brand,
                    Sizes = sizes, Colors = colors, Material = material, Description = description };

        db.Products.AddRange(
            P(men, "Classic Cotton T-Shirt", 499, 60, "Trendy Basics", "S, M, L, XL, XXL", "White, Black, Navy", "100% Cotton",
                "Soft round-neck tee with a regular fit. Easy to wash and great for everyday wear."),
            P(men, "Linen Casual Shirt", 1299, 25, "Coastline", "M, L, XL", "Sky Blue, Beige", "Linen",
                "Breathable linen shirt with a button-down collar. Keeps you cool in summer."),
            P(men, "Slim Fit Denim Jeans", 1599, 30, "DenimCo", "30, 32, 34, 36", "Dark Blue, Black", "Cotton Stretch Denim",
                "Mid-rise slim fit jeans with a little stretch for comfort."),
            P(men, "Cotton Chino Trousers", 1199, 4, "Urban Fit", "30, 32, 34", "Khaki, Olive", "Cotton Twill",
                "Smart-casual chinos that work for office and weekends."),
            P(women, "Floral Summer Dress", 1499, 20, "Bloom", "XS, S, M, L", "Pink Floral, Yellow Floral", "Rayon",
                "Light, flowy knee-length dress with a floral print."),
            P(women, "High-Waist Palazzo Pants", 899, 35, "Bloom", "S, M, L, XL", "Black, Maroon, Teal", "Viscose",
                "Wide-leg palazzo pants with an elastic waist."),
            P(women, "Knit Winter Cardigan", 1799, 15, "Cozy Knits", "S, M, L", "Grey, Cream", "Acrylic Wool Blend",
                "Warm button-front cardigan for cool evenings."),
            P(ethnic, "Block Print Cotton Kurta", 999, 40, "Desi Threads", "S, M, L, XL", "Indigo, Mustard", "Cotton",
                "Hand block-printed straight kurta with three-quarter sleeves."),
            P(ethnic, "Silk Blend Saree", 3499, 10, "Desi Threads", "Free Size", "Red, Royal Blue", "Silk Blend",
                "Festive saree with a zari border and an unstitched blouse piece."),
            P(kids, "Kids Hooded Sweatshirt", 799, 3, "Little Ones", "2-3Y, 4-5Y, 6-7Y, 8-9Y", "Red, Green", "Cotton Fleece",
                "Cosy hoodie with a front pocket, soft on young skin."));

        await db.SaveChangesAsync();
        await AddSamplePicturesAsync(db);
        logger.LogInformation("Added 10 sample clothing products.");
    }

    /// <summary>Built-in pictures (wwwroot/samples) for the sample clothes.</summary>
    private static readonly Dictionary<string, string> SamplePictures = new()
    {
        ["Classic Cotton T-Shirt"] = "tshirt",
        ["Linen Casual Shirt"] = "linen-shirt",
        ["Slim Fit Denim Jeans"] = "jeans",
        ["Cotton Chino Trousers"] = "chinos",
        ["Floral Summer Dress"] = "floral-dress",
        ["High-Waist Palazzo Pants"] = "palazzo",
        ["Knit Winter Cardigan"] = "cardigan",
        ["Block Print Cotton Kurta"] = "kurta",
        ["Silk Blend Saree"] = "saree",
        ["Kids Hooded Sweatshirt"] = "kids-hoodie",
    };

    /// <summary>Gives each sample product its picture if it has no pictures or videos yet (safe to run on every start).</summary>
    private static async Task AddSamplePicturesAsync(AppDbContext db)
    {
        var names = SamplePictures.Keys.ToList();
        var bare = await db.Products
            .Where(p => names.Contains(p.Name) && !p.Images.Any())
            .Select(p => new { p.Id, p.Name })
            .ToListAsync();
        if (bare.Count == 0) return;

        db.ProductImages.AddRange(bare.Select(p => new ProductImage
        {
            ProductId = p.Id,
            ImageUrl = $"/samples/{SamplePictures[p.Name]}.svg",
            Type = MediaType.Image,
        }));
        await db.SaveChangesAsync();
    }

    /// <summary>Demo customers for local development only: one approved, one waiting for approval.</summary>
    private static async Task SeedDemoCustomersAsync(AppDbContext db, PasswordService passwords, ILogger logger)
    {
        const string demoPassword = "Demo@12345";

        var customer = new User { Name = "Demo Customer", Email = "customer@demo.multimart", Role = UserRole.Customer,
                                  Phone = "9000000000", ApprovalStatus = ApprovalStatus.Approved };
        customer.PasswordHash = passwords.Hash(customer, demoPassword);
        customer.Addresses.Add(new Address { Label = "Home", Line1 = "12 Park Street", City = "Hyderabad", PostalCode = "500001" });

        var pending = new User { Name = "New Customer", Email = "pending@demo.multimart", Role = UserRole.Customer,
                                 Phone = "9000000002", ApprovalStatus = ApprovalStatus.Pending };
        pending.PasswordHash = passwords.Hash(pending, demoPassword);

        db.Users.AddRange(customer, pending);
        await db.SaveChangesAsync();
        logger.LogInformation("Seeded demo customers. They use the password {Password}.", demoPassword);
    }
}
