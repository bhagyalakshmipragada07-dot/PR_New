using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace MultiMart.Api.Tests;

public class SecurityTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Admin_cannot_read_or_change_another_business_products()
    {
        var grocery = await factory.LoginAsync(Demo.GroceryAdmin);
        var clothing = await factory.LoginAsync(Demo.ClothingAdmin);

        var groceryProducts = await grocery.GetJsonAsync("/api/admin/products");
        var groceryProductId = groceryProducts[0].GetProperty("id").GetInt32();

        // Clothing admin only ever sees its own products...
        var clothingProducts = await clothing.GetJsonAsync("/api/admin/products");
        Assert.DoesNotContain(clothingProducts.EnumerateArray(), p => p.GetProperty("id").GetInt32() == groceryProductId);

        // ...and cannot read, edit, restock or delete a product of the grocery business.
        Assert.Equal(HttpStatusCode.NotFound, (await clothing.GetAsync($"/api/admin/products/{groceryProductId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await clothing.PutAsJsonAsync($"/api/admin/products/{groceryProductId}",
            new { name = "Hacked", price = 1, stock = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await clothing.PatchAsJsonAsync($"/api/admin/products/{groceryProductId}/stock",
            new { stock = 0 })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await clothing.DeleteAsync($"/api/admin/products/{groceryProductId}")).StatusCode);
    }

    [Fact]
    public async Task Admin_cannot_put_product_into_another_business_category()
    {
        var grocery = await factory.LoginAsync(Demo.GroceryAdmin);
        var clothing = await factory.LoginAsync(Demo.ClothingAdmin);
        var groceryCategoryId = (await grocery.GetJsonAsync("/api/admin/categories"))[0].GetProperty("id").GetInt32();

        var response = await clothing.PostAsJsonAsync("/api/admin/products",
            new { name = "Sneaky", price = 10, stock = 1, categoryId = groceryCategoryId });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData(Demo.Customer, "/api/admin/dashboard")]
    [InlineData(Demo.Customer, "/api/superadmin/dashboard")]
    [InlineData(Demo.ClothingAdmin, "/api/superadmin/dashboard")]
    [InlineData(Demo.SuperAdmin, "/api/cart")]
    public async Task Roles_cannot_use_other_roles_endpoints(string email, string url)
    {
        var client = await factory.LoginAsync(email);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(url)).StatusCode);
    }

    [Fact]
    public async Task Anonymous_requests_to_protected_endpoints_are_rejected()
    {
        var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/admin/dashboard")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/orders")).StatusCode);
    }

    [Fact]
    public async Task Pending_business_admin_can_see_status_but_not_manage_products()
    {
        // Register a fresh business so this test doesn't depend on other tests approving the demo one.
        var anon = factory.CreateClient();
        (await anon.PostAsJsonAsync("/api/auth/register-business", new
        {
            name = "Pending Owner", email = "pending.owner@example.com", password = "Password123", businessName = "Pending Shop",
        })).EnsureSuccessStatusCode();
        var admin = await factory.LoginAsync("pending.owner@example.com", "Password123");

        var business = await admin.GetJsonAsync("/api/admin/business");
        Assert.Equal("Pending", business.GetProperty("status").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync("/api/admin/products")).StatusCode);
    }

    [Fact]
    public async Task Pending_business_is_hidden_from_customers_until_approved()
    {
        var anon = factory.CreateClient();
        var before = await anon.GetJsonAsync("/api/businesses");
        Assert.DoesNotContain(before.EnumerateArray(), b => b.GetProperty("name").GetString() == "Glow Beauty");

        var superAdmin = await factory.LoginAsync(Demo.SuperAdmin);
        var pending = await superAdmin.GetJsonAsync("/api/superadmin/businesses?status=Pending");
        var beautyId = pending.EnumerateArray().First(b => b.GetProperty("name").GetString() == "Glow Beauty").GetProperty("id").GetInt32();
        (await superAdmin.PostAsync($"/api/superadmin/businesses/{beautyId}/approve", null)).EnsureSuccessStatusCode();

        var after = await anon.GetJsonAsync("/api/businesses");
        Assert.Contains(after.EnumerateArray(), b => b.GetProperty("name").GetString() == "Glow Beauty");
        var beauty = await factory.LoginAsync(Demo.BeautyAdmin);
        Assert.Equal(HttpStatusCode.OK, (await beauty.GetAsync("/api/admin/products")).StatusCode);
    }

    [Fact]
    public async Task Suspending_a_user_blocks_existing_tokens_and_login()
    {
        var anon = factory.CreateClient();
        var reg = await anon.PostAsJsonAsync("/api/auth/register",
            new { name = "Temp User", email = "temp.user@example.com", password = "Password123" });
        reg.EnsureSuccessStatusCode();
        var auth = await reg.JsonAsync();
        var userId = auth.GetProperty("user").GetProperty("id").GetInt32();
        var customer = await factory.LoginAsync("temp.user@example.com", "Password123");
        Assert.Equal(HttpStatusCode.OK, (await customer.GetAsync("/api/cart")).StatusCode);

        var superAdmin = await factory.LoginAsync(Demo.SuperAdmin);
        (await superAdmin.PatchAsJsonAsync($"/api/superadmin/users/{userId}/status", new { isActive = false })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.Unauthorized, (await customer.GetAsync("/api/cart")).StatusCode);
        var login = await anon.PostAsJsonAsync("/api/auth/login", new { email = "temp.user@example.com", password = "Password123" });
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
        var refresh = await anon.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = auth.GetProperty("refreshToken").GetString() });
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }

    [Fact]
    public async Task Wrong_password_is_rejected_and_validation_errors_are_reported()
    {
        var anon = factory.CreateClient();
        var login = await anon.PostAsJsonAsync("/api/auth/login", new { email = Demo.Customer, password = "wrong-password" });
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);

        var register = await anon.PostAsJsonAsync("/api/auth/register", new { name = "X", email = "not-an-email", password = "short" });
        Assert.Equal(HttpStatusCode.BadRequest, register.StatusCode);
        var problem = await register.JsonAsync();
        Assert.True(problem.GetProperty("errors").TryGetProperty("Email", out _));
    }

    [Fact]
    public async Task Refresh_token_rotates_and_old_token_stops_working()
    {
        var anon = factory.CreateClient();
        var login = await (await anon.PostAsJsonAsync("/api/auth/login", new { email = Demo.Customer, password = ApiFactory.Password })).JsonAsync();
        var first = login.GetProperty("refreshToken").GetString();

        var refreshed = await anon.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = first });
        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
        Assert.NotEqual(first, (await refreshed.JsonAsync()).GetProperty("refreshToken").GetString());

        var reused = await anon.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = first });
        Assert.Equal(HttpStatusCode.Unauthorized, reused.StatusCode);
    }

    [Fact]
    public async Task Upload_rejects_files_that_are_not_images()
    {
        var clothing = await factory.LoginAsync(Demo.ClothingAdmin);
        var productId = (await clothing.GetJsonAsync("/api/admin/products"))[0].GetProperty("id").GetInt32();

        using var fake = new MultipartFormDataContent { { new ByteArrayContent("<script>alert(1)</script>"u8.ToArray()), "file", "evil.png" } };
        Assert.Equal(HttpStatusCode.BadRequest, (await clothing.PostAsync($"/api/admin/products/{productId}/images", fake)).StatusCode);

        byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];
        using var real = new MultipartFormDataContent { { new ByteArrayContent(png), "file", "photo.png" } };
        var upload = await clothing.PostAsync($"/api/admin/products/{productId}/images", real);
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);
        var url = (await upload.JsonAsync()).GetProperty("url").GetString()!;
        Assert.Equal(HttpStatusCode.OK, (await factory.CreateClient().GetAsync(url)).StatusCode);
    }
}
