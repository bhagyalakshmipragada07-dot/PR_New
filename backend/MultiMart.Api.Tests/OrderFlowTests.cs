using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace MultiMart.Api.Tests;

public class OrderFlowTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static async Task<(int ProductId, int BusinessId, int Stock)> FindProductAsync(HttpClient client, string name)
    {
        var page = await client.GetJsonAsync($"/api/products?search={Uri.EscapeDataString(name)}");
        var p = page.GetProperty("items")[0];
        return (p.GetProperty("id").GetInt32(), p.GetProperty("businessId").GetInt32(), p.GetProperty("stock").GetInt32());
    }

    [Fact]
    public async Task Customer_orders_and_admin_delivers_end_to_end()
    {
        var customer = await factory.LoginAsync(Demo.Customer);
        var (productId, businessId, stockBefore) = await FindProductAsync(customer, "Cotton T-Shirt");
        var addressId = (await customer.GetJsonAsync("/api/addresses"))[0].GetProperty("id").GetInt32();

        (await customer.PostAsJsonAsync("/api/cart/items", new { productId, quantity = 2 })).EnsureSuccessStatusCode();
        var cart = await customer.GetJsonAsync("/api/cart");
        Assert.Equal(998m, cart[0].GetProperty("subtotal").GetDecimal());

        var placed = await customer.PostAsJsonAsync("/api/orders", new { businessId, addressId });
        Assert.Equal(HttpStatusCode.Created, placed.StatusCode);
        var order = await placed.JsonAsync();
        var orderId = order.GetProperty("id").GetInt32();
        Assert.Equal("Pending", order.GetProperty("status").GetString());
        Assert.Equal("CashOnDelivery", order.GetProperty("paymentMethod").GetString());
        Assert.Equal(0, (await customer.GetJsonAsync("/api/cart")).GetArrayLength());

        var (_, _, stockAfter) = await FindProductAsync(customer, "Cotton T-Shirt");
        Assert.Equal(stockBefore - 2, stockAfter);

        // The clothing admin sees the order; the grocery admin does not.
        var clothing = await factory.LoginAsync(Demo.ClothingAdmin);
        var grocery = await factory.LoginAsync(Demo.GroceryAdmin);
        Assert.Equal(HttpStatusCode.NotFound, (await grocery.GetAsync($"/api/admin/orders/{orderId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await grocery.PatchAsJsonAsync($"/api/admin/orders/{orderId}", new { status = "Confirmed" })).StatusCode);

        // Invalid jump is refused; the normal path works.
        Assert.Equal(HttpStatusCode.BadRequest, (await clothing.PatchAsJsonAsync($"/api/admin/orders/{orderId}", new { status = "Delivered" })).StatusCode);
        foreach (var status in new[] { "Confirmed", "Processing", "Shipped", "Delivered" })
            (await clothing.PatchAsJsonAsync($"/api/admin/orders/{orderId}", new { status })).EnsureSuccessStatusCode();

        var delivered = await customer.GetJsonAsync($"/api/orders/{orderId}");
        Assert.Equal("Delivered", delivered.GetProperty("status").GetString());
        Assert.Equal("Paid", delivered.GetProperty("paymentStatus").GetString());

        var dashboard = await clothing.GetJsonAsync("/api/admin/dashboard");
        Assert.True(dashboard.GetProperty("totalSales").GetDecimal() >= 998m);
        Assert.True(dashboard.GetProperty("bestSellers").GetArrayLength() > 0);
        Assert.True((await clothing.GetJsonAsync("/api/admin/customers")).GetArrayLength() > 0);
        Assert.True((await clothing.GetJsonAsync("/api/admin/reports/sales")).GetProperty("deliveredOrders").GetInt32() >= 1);

        // Now the customer can review the product.
        var review = await customer.PostAsJsonAsync($"/api/products/{productId}/reviews", new { rating = 5, comment = "Great fit" });
        Assert.Equal(HttpStatusCode.OK, review.StatusCode);
        var detail = await customer.GetJsonAsync($"/api/products/{productId}");
        Assert.Equal(5.0, detail.GetProperty("rating").GetDouble());

        var platform = await (await factory.LoginAsync(Demo.SuperAdmin)).GetJsonAsync("/api/superadmin/dashboard");
        Assert.True(platform.GetProperty("totalOrders").GetInt32() >= 1);
    }

    [Fact]
    public async Task Cannot_order_more_than_stock_and_cancel_restores_stock()
    {
        var customer = await factory.LoginAsync(Demo.Customer);
        var (productId, businessId, stock) = await FindProductAsync(customer, "Sugar 1kg");
        var addressId = (await customer.GetJsonAsync("/api/addresses"))[0].GetProperty("id").GetInt32();

        var tooMany = await customer.PostAsJsonAsync("/api/cart/items", new { productId, quantity = stock + 1 });
        Assert.Equal(HttpStatusCode.Conflict, tooMany.StatusCode);

        (await customer.PostAsJsonAsync("/api/cart/items", new { productId, quantity = stock })).EnsureSuccessStatusCode();
        var order = await (await customer.PostAsJsonAsync("/api/orders", new { businessId, addressId })).JsonAsync();
        Assert.Equal(0, (await FindProductAsync(customer, "Sugar 1kg")).Stock);

        var cancel = await customer.PostAsync($"/api/orders/{order.GetProperty("id").GetInt32()}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        Assert.Equal(stock, (await FindProductAsync(customer, "Sugar 1kg")).Stock);
    }

    [Fact]
    public async Task Customer_cannot_order_with_someone_elses_address()
    {
        var other = factory.CreateClient();
        (await other.PostAsJsonAsync("/api/auth/register",
            new { name = "Other Customer", email = "other@example.com", password = "Password123" })).EnsureSuccessStatusCode();
        var otherClient = await factory.LoginAsync("other@example.com", "Password123");
        var (productId, businessId, _) = await FindProductAsync(otherClient, "Basmati");
        (await otherClient.PostAsJsonAsync("/api/cart/items", new { productId, quantity = 1 })).EnsureSuccessStatusCode();

        var demoCustomer = await factory.LoginAsync(Demo.Customer);
        var foreignAddressId = (await demoCustomer.GetJsonAsync("/api/addresses"))[0].GetProperty("id").GetInt32();

        var response = await otherClient.PostAsJsonAsync("/api/orders", new { businessId, addressId = foreignAddressId });
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Business_registration_requires_super_admin_approval()
    {
        var anon = factory.CreateClient();
        var reg = await anon.PostAsJsonAsync("/api/auth/register-business", new
        {
            name = "New Owner", email = "owner@newshop.com", password = "Password123", businessName = "New Electronics",
        });
        reg.EnsureSuccessStatusCode();
        var user = (await reg.JsonAsync()).GetProperty("user");
        Assert.Equal("BusinessAdmin", user.GetProperty("role").GetString());
        Assert.Equal("Pending", user.GetProperty("businessStatus").GetString());

        var superAdmin = await factory.LoginAsync(Demo.SuperAdmin);
        var id = user.GetProperty("businessId").GetInt32();
        var rejected = await (await superAdmin.PostAsJsonAsync($"/api/superadmin/businesses/{id}/reject", new { reason = "Incomplete details" })).JsonAsync();
        Assert.Equal("Rejected", rejected.GetProperty("business").GetProperty("status").GetString());
        Assert.Equal("Incomplete details", rejected.GetProperty("business").GetProperty("statusReason").GetString());

        var logs = await superAdmin.GetJsonAsync($"/api/superadmin/audit-logs?businessId={id}");
        Assert.Contains(logs.EnumerateArray(), l => l.GetProperty("action").GetString() == "superadmin.business_reject");
    }
}
