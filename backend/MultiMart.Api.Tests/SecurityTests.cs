using System.Net;
using System.Net.Http.Json;

namespace MultiMart.Api.Tests;

public class SecurityTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Theory]
    [InlineData("/api/admin/dashboard")]
    [InlineData("/api/admin/products")]
    [InlineData("/api/admin/customers")]
    public async Task Customers_cannot_use_admin_endpoints(string url)
    {
        var client = await factory.LoginAsync(Demo.Customer);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(url)).StatusCode);
    }

    [Theory]
    [InlineData("/api/cart")]
    [InlineData("/api/orders")]
    public async Task Admin_cannot_use_customer_endpoints(string url)
    {
        var client = await factory.LoginAdminAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(url)).StatusCode);
    }

    [Fact]
    public async Task Anonymous_requests_to_protected_endpoints_are_rejected()
    {
        var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/admin/dashboard")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/orders")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/products")).StatusCode);
    }

    [Fact]
    public async Task Store_info_is_public_and_ten_sample_clothes_are_seeded()
    {
        var store = await factory.CreateClient().GetJsonAsync("/api/store");
        Assert.Equal("Trendy Threads", store.GetProperty("name").GetString());

        var customer = await factory.LoginAsync(Demo.Customer);
        Assert.True((await customer.GetJsonAsync("/api/categories")).GetArrayLength() >= 4);
        var products = await customer.GetJsonAsync("/api/products?pageSize=50");
        Assert.True(products.GetProperty("total").GetInt32() >= 10);
    }

    [Fact]
    public async Task Admin_signs_in_with_username_or_email()
    {
        var anon = factory.CreateClient();
        var byName = await anon.PostAsJsonAsync("/api/auth/login", new { login = "TestAdmin", password = Demo.AdminPassword });
        Assert.Equal(HttpStatusCode.OK, byName.StatusCode);
        Assert.Equal("BusinessAdmin", (await byName.JsonAsync()).GetProperty("user").GetProperty("role").GetString());

        var byEmail = await anon.PostAsJsonAsync("/api/auth/login", new { login = Demo.StoreAdmin, password = Demo.AdminPassword });
        Assert.Equal(HttpStatusCode.OK, byEmail.StatusCode);
    }

    [Fact]
    public async Task Super_admin_and_business_registration_are_not_available()
    {
        var client = factory.CreateClient();
        var register = await client.PostAsJsonAsync("/api/auth/register-business",
            new { name = "X Y", email = "x@example.com", password = "Password123", businessName = "Shop" });
        Assert.Equal(HttpStatusCode.NotFound, register.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/superadmin/dashboard")).StatusCode);
    }

    [Fact]
    public async Task New_customer_sees_products_only_after_admin_approval()
    {
        var anon = factory.CreateClient();
        var reg = await anon.PostAsJsonAsync("/api/auth/register",
            new { name = "New Shopper", email = "shopper@example.com", password = "Password123" });
        reg.EnsureSuccessStatusCode();
        var user = (await reg.JsonAsync()).GetProperty("user");
        Assert.Equal("Customer", user.GetProperty("role").GetString());
        Assert.Equal("Pending", user.GetProperty("approvalStatus").GetString());
        var id = user.GetProperty("id").GetInt32();

        var shopper = await factory.LoginAsync("shopper@example.com", "Password123");
        Assert.Equal(HttpStatusCode.Forbidden, (await shopper.GetAsync("/api/products")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await shopper.GetAsync("/api/cart")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await shopper.GetAsync("/api/admin/products")).StatusCode);

        var admin = await factory.LoginAdminAsync();
        var pending = await admin.GetJsonAsync("/api/admin/customers?status=Pending");
        Assert.Contains(pending.EnumerateArray(), c => c.GetProperty("id").GetInt32() == id);
        Assert.True((await admin.GetJsonAsync("/api/admin/dashboard")).GetProperty("pendingCustomers").GetInt32() >= 1);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/admin/customers/{id}/approve", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await shopper.GetAsync("/api/products")).StatusCode);
        Assert.Equal("Approved", (await shopper.GetJsonAsync("/api/auth/me")).GetProperty("approvalStatus").GetString());
    }

    [Fact]
    public async Task Rejected_customer_cannot_sign_in()
    {
        var reg = await factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new { name = "Spam Shopper", email = "spam@example.com", password = "Password123" });
        var id = (await reg.JsonAsync()).GetProperty("user").GetProperty("id").GetInt32();

        var admin = await factory.LoginAdminAsync();
        (await admin.PostAsync($"/api/admin/customers/{id}/reject", null)).EnsureSuccessStatusCode();

        var login = await factory.CreateClient().PostAsJsonAsync("/api/auth/login", new { login = "spam@example.com", password = "Password123" });
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
    }

    [Fact]
    public async Task Wrong_password_is_rejected_and_validation_errors_are_reported()
    {
        var anon = factory.CreateClient();
        var login = await anon.PostAsJsonAsync("/api/auth/login", new { login = Demo.Customer, password = "wrong-password" });
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);

        var register = await anon.PostAsJsonAsync("/api/auth/register", new { name = "X", email = "not-an-email", password = "short" });
        Assert.Equal(HttpStatusCode.BadRequest, register.StatusCode);
        Assert.True((await register.JsonAsync()).GetProperty("errors").TryGetProperty("Email", out _));
    }

    [Fact]
    public async Task Refresh_token_rotates_and_old_token_stops_working()
    {
        var anon = factory.CreateClient();
        var login = await (await anon.PostAsJsonAsync("/api/auth/login", new { login = Demo.Customer, password = ApiFactory.Password })).JsonAsync();
        var first = login.GetProperty("refreshToken").GetString();

        var refreshed = await anon.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = first });
        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
        Assert.NotEqual(first, (await refreshed.JsonAsync()).GetProperty("refreshToken").GetString());

        var reused = await anon.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = first });
        Assert.Equal(HttpStatusCode.Unauthorized, reused.StatusCode);
    }

    [Fact]
    public async Task Upload_accepts_pictures_and_videos_and_rejects_other_files()
    {
        var admin = await factory.LoginAdminAsync();
        var productId = (await admin.GetJsonAsync("/api/admin/products"))[0].GetProperty("id").GetInt32();
        var url = $"/api/admin/products/{productId}/media";
        var customer = await factory.LoginAsync(Demo.Customer);
        var before = (await customer.GetJsonAsync($"/api/products/{productId}")).GetProperty("media").GetArrayLength();

        using var fake = new MultipartFormDataContent { { new ByteArrayContent("<script>alert(1)</script>"u8.ToArray()), "file", "evil.png" } };
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsync(url, fake)).StatusCode);

        byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];
        using var picture = new MultipartFormDataContent { { new ByteArrayContent(png), "file", "photo.png" } };
        var upload = await admin.PostAsync(url, picture);
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);
        var image = await upload.JsonAsync();
        Assert.Equal("Image", image.GetProperty("type").GetString());
        Assert.Equal(HttpStatusCode.OK, (await factory.CreateClient().GetAsync(image.GetProperty("url").GetString())).StatusCode);

        byte[] mp4 = [0, 0, 0, 0x18, (byte)'f', (byte)'t', (byte)'y', (byte)'p', (byte)'m', (byte)'p', (byte)'4', (byte)'2', 0, 0, 0, 0];
        using var video = new MultipartFormDataContent { { new ByteArrayContent(mp4), "file", "clip.mp4" } };
        var videoUpload = await admin.PostAsync(url, video);
        Assert.Equal(HttpStatusCode.Created, videoUpload.StatusCode);
        Assert.Equal("Video", (await videoUpload.JsonAsync()).GetProperty("type").GetString());

        var detail = await customer.GetJsonAsync($"/api/products/{productId}");
        Assert.Equal(before + 2, detail.GetProperty("media").GetArrayLength());
    }

    [Fact]
    public async Task Sample_clothes_come_with_pictures()
    {
        var customer = await factory.LoginAsync(Demo.Customer);
        var products = (await customer.GetJsonAsync("/api/products?pageSize=50")).GetProperty("items");
        var withPictures = products.EnumerateArray().Where(p => p.GetProperty("imageUrl").GetString() is not null).ToList();
        Assert.True(withPictures.Count >= 10);
        var picture = withPictures[0].GetProperty("imageUrl").GetString()!;
        var response = await factory.CreateClient().GetAsync(picture);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("image/svg+xml", response.Content.Headers.ContentType?.MediaType);
    }
}
