using MultiMart.Api.Data;
using MultiMart.Api.Domain;

namespace MultiMart.Api.Infrastructure;

/// <summary>Adds audit entries to the current unit of work; they are saved with the caller's SaveChanges.</summary>
public sealed class AuditService(AppDbContext db)
{
    public void Log(int? userId, string action, string? details = null, int? businessId = null) =>
        db.AuditLogs.Add(new AuditLog
        {
            UserId = userId,
            BusinessId = businessId,
            Action = action,
            Details = details is { Length: > 1000 } ? details[..1000] : details,
        });
}
