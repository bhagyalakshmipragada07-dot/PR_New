using Microsoft.EntityFrameworkCore;
using MultiMart.Api.Data;
using MultiMart.Api.Domain;

namespace MultiMart.Api.Infrastructure;

/// <summary>
/// The business (tenant) of the signed-in Business Admin for the current request.
/// It is resolved on the server from the user's id; a business id sent by the app is never trusted.
/// </summary>
public sealed class TenantContext
{
    public Business? Business { get; set; }

    public int BusinessId => Business?.Id
        ?? throw new InvalidOperationException("Tenant was not resolved. Add RequireBusiness() to the endpoint group.");
}

public static class TenantExtensions
{
    /// <summary>
    /// Resolves the signed-in admin's own business into <see cref="TenantContext"/>.
    /// With <paramref name="requireActive"/>, requests are refused until the Super Admin has approved the business.
    /// </summary>
    public static RouteGroupBuilder RequireBusiness(this RouteGroupBuilder group, bool requireActive) =>
        group.AddEndpointFilter(async (context, next) =>
        {
            var http = context.HttpContext;
            var db = http.RequestServices.GetRequiredService<AppDbContext>();
            var userId = http.User.UserId();

            var business = await db.Businesses.FirstOrDefaultAsync(b => b.OwnerId == userId);
            if (business is null)
                return Problems.Forbidden("No business is linked to this account.");

            if (requireActive && business.Status != BusinessStatus.Active)
                return Problems.Forbidden(business.Status switch
                {
                    BusinessStatus.Pending => "Your business is waiting for Super Admin approval.",
                    BusinessStatus.Rejected => "Your business registration was rejected.",
                    BusinessStatus.Suspended => "Your business has been suspended.",
                    _ => "Your business is not active.",
                });

            http.RequestServices.GetRequiredService<TenantContext>().Business = business;
            return await next(context);
        });
}
