using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;

namespace MultiMart.Api.Infrastructure;

public static class ApprovalExtensions
{
    /// <summary>
    /// Customers must be approved by the store admin before using these endpoints.
    /// Checked against the database on every request, so approval takes effect immediately.
    /// </summary>
    public static RouteGroupBuilder RequireApprovedCustomer(this RouteGroupBuilder group) =>
        group.AddEndpointFilter(async (context, next) =>
        {
            var http = context.HttpContext;
            if (http.User.IsInRole(Policies.Customer))
            {
                var db = http.RequestServices.GetRequiredService<AppDbContext>();
                var userId = http.User.UserId();
                var status = await db.Users.Where(u => u.Id == userId).Select(u => u.ApprovalStatus).FirstOrDefaultAsync();
                if (status != ApprovalStatus.Approved)
                    return Problems.Forbidden("Your account is waiting for approval by the store admin.");
            }
            return await next(context);
        });
}
