using System.Net;
using System.Net.Http.Json;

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
    public async Task Customer_orders_and_store_admin_delivers_end_to_end()
    {
        var customer = await factory.LoginAsync(Demo.Customer);
        var (productId, storeId, stockBefore) = await FindProductAsync(customer, "Cotton T-Shirt");
        var addressId = (await customer.GetJsonAsync("/api/addresses"))[0].GetProperty("id").GetInt32();

        (await customer.PostAsJsonAsync("/api/cart/items", new { productId, quantity = 2 })).EnsureSuccessStatusCode();
        Assert.Equal(998m, (await customer.GetJsonAsync("/api/cart"))[0].GetProperty("subtotal").GetDecimal());

        var placed = await customer.PostAsJsonAsync("/api/orders", new { businessId = storeId, addressId });
        Assert.Equal(HttpStatusCode.Created, placed.StatusCode);
        var orderId = (await placed.JsonAsync()).GetProperty("id").GetInt32();
        Assert.Equal(stockBefore - 2, (await FindProductAsync(customer, "Cotton T-Shirt")).Stock);

        var admin = await factory.LoginAdminAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PatchAsJsonAsync($"/api/admin/orders/{orderId}", new { status = "Delivered" })).StatusCode);
        foreach (var status in new[] { "Confirmed", "Processing", "Shipped", "Delivered" })
            (await admin.PatchAsJsonAsync($"/api/admin/orders/{orderId}", new { status })).EnsureSuccessStatusCode();

        var delivered = await customer.GetJsonAsync($"/api/orders/{orderId}");
        Assert.Equal("Delivered", delivered.GetProperty("status").GetString());
        Assert.Equal("Paid", delivered.GetProperty("paymentStatus").GetString());

        var dashboard = await admin.GetJsonAsync("/api/admin/dashboard");
        Assert.True(dashboard.GetProperty("totalSales").GetDecimal() >= 998m);
        Assert.True((await admin.GetJsonAsync("/api/admin/customers")).GetArrayLength() > 0);

        var review = await customer.PostAsJsonAsync($"/api/products/{productId}/reviews", new { rating = 5, comment = "Great fit" });
        Assert.Equal(HttpStatusCode.OK, review.StatusCode);
        Assert.Equal(5.0, (await customer.GetJsonAsync($"/api/products/{productId}")).GetProperty("rating").GetDouble());
    }

    [Fact]
    public async Task Cannot_order_more_than_stock_and_cancel_restores_stock()
    {
        var customer = await factory.LoginAsync(Demo.Customer);
        var (productId, storeId, stock) = await FindProductAsync(customer, "Chino Trousers");
        var addressId = (await customer.GetJsonAsync("/api/addresses"))[0].GetProperty("id").GetInt32();

        Assert.Equal(HttpStatusCode.Conflict, (await customer.PostAsJsonAsync("/api/cart/items", new { productId, quantity = stock + 1 })).StatusCode);

        (await customer.PostAsJsonAsync("/api/cart/items", new { productId, quantity = stock })).EnsureSuccessStatusCode();
        var order = await (await customer.PostAsJsonAsync("/api/orders", new { businessId = storeId, addressId })).JsonAsync();
        Assert.Equal(0, (await FindProductAsync(customer, "Chino Trousers")).Stock);

        Assert.Equal(HttpStatusCode.OK, (await customer.PostAsync($"/api/orders/{order.GetProperty("id").GetInt32()}/cancel", null)).StatusCode);
        Assert.Equal(stock, (await FindProductAsync(customer, "Chino Trousers")).Stock);
    }

    [Fact]
    public async Task Customer_cannot_see_or_cancel_another_customers_order()
    {
        var customer = await factory.LoginAsync(Demo.Customer);
        var (productId, storeId, _) = await FindProductAsync(customer, "Cotton Kurta");
        var addressId = (await customer.GetJsonAsync("/api/addresses"))[0].GetProperty("id").GetInt32();
        (await customer.PostAsJsonAsync("/api/cart/items", new { productId, quantity = 1 })).EnsureSuccessStatusCode();
        var orderId = (await (await customer.PostAsJsonAsync("/api/orders", new { businessId = storeId, addressId })).JsonAsync()).GetProperty("id").GetInt32();

        var other = await factory.RegisterApprovedCustomerAsync("other@example.com");

        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/orders/{orderId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PostAsync($"/api/orders/{orderId}/cancel", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PostAsJsonAsync("/api/orders", new { businessId = storeId, addressId })).StatusCode);
    }
}
