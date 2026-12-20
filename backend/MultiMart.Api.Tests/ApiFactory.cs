using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace MultiMart.Api.Tests;

/// <summary>Runs the real API against a throwaway SQLite database with demo data seeded.</summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    private readonly string _dir = Path.Combine(Path.GetTempPath(), "multimart-tests", Guid.NewGuid().ToString("N"));

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    public const string Password = "Demo@12345";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        Directory.CreateDirectory(_dir);
        builder.UseEnvironment("Development");
        builder.UseSetting("Database:Provider", "Sqlite");
        builder.UseSetting("ConnectionStrings:Default", $"Data Source={Path.Combine(_dir, "test.db")}");
        builder.UseSetting("Storage:UploadsPath", Path.Combine(_dir, "uploads"));
        builder.UseSetting("RateLimiting:AuthPerMinute", "1000");
        builder.UseSetting("Seed:DemoData", "true");
        builder.UseSetting("Seed:StoreAdminUsername", Demo.AdminUsername);
        builder.UseSetting("Seed:StoreAdminEmail", Demo.StoreAdmin);
        builder.UseSetting("Seed:StoreAdminPassword", Demo.AdminPassword);
    }

    public async Task<HttpClient> LoginAsync(string login, string password = Password)
    {
        var client = CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/login", new { login, password });
        response.EnsureSuccessStatusCode();
        var auth = await response.Content.ReadFromJsonAsync<JsonElement>(Json);
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", auth.GetProperty("accessToken").GetString());
        return client;
    }

    public Task<HttpClient> LoginAdminAsync() => LoginAsync(Demo.AdminUsername, Demo.AdminPassword);

    /// <summary>Registers a new customer and has the store admin approve them.</summary>
    public async Task<HttpClient> RegisterApprovedCustomerAsync(string email, string password = "Password123")
    {
        var reg = await CreateClient().PostAsJsonAsync("/api/auth/register", new { name = "Test Shopper", email, password });
        reg.EnsureSuccessStatusCode();
        var id = (await reg.JsonAsync()).GetProperty("user").GetProperty("id").GetInt32();
        var admin = await LoginAdminAsync();
        (await admin.PostAsync($"/api/admin/customers/{id}/approve", null)).EnsureSuccessStatusCode();
        return await LoginAsync(email, password);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        try { Directory.Delete(_dir, recursive: true); } catch (IOException) { /* SQLite may still hold the file briefly. */ }
    }
}

public static class Demo
{
    public const string StoreAdmin = "admin@test.store";
    public const string AdminUsername = "testadmin";
    public const string AdminPassword = "Admin@Test123";
    public const string PendingCustomer = "pending@demo.multimart";
    public const string Customer = "customer@demo.multimart";
}

public static class HttpExtensions
{
    public static async Task<JsonElement> JsonAsync(this HttpResponseMessage response) =>
        await response.Content.ReadFromJsonAsync<JsonElement>(ApiFactory.Json);

    public static async Task<JsonElement> GetJsonAsync(this HttpClient client, string url)
    {
        var response = await client.GetAsync(url);
        Assert.True(response.IsSuccessStatusCode, $"GET {url} -> {(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        return await response.JsonAsync();
    }
}
