using MultiMart.Api.Domain;

namespace MultiMart.Api.Services;

/// <summary>Stores product pictures and videos on local disk under the uploads folder, served at /uploads.</summary>
public sealed class ImageStorage(IConfiguration config, IWebHostEnvironment env)
{
    public const long MaxImageBytes = 5 * 1024 * 1024;
    public const long MaxVideoBytes = 50 * 1024 * 1024;
    public const string RequestPath = "/uploads";

    public string Root
    {
        get
        {
            var configured = config["Storage:UploadsPath"];
            var root = string.IsNullOrWhiteSpace(configured)
                ? Path.Combine(env.ContentRootPath, "uploads")
                : Path.GetFullPath(configured);
            Directory.CreateDirectory(root);
            return root;
        }
    }

    /// <summary>Saves an uploaded picture or video and returns its URL path and type, or an error message.</summary>
    public async Task<(string? Url, MediaType Type, string? Error)> SaveAsync(int businessId, IFormFile file)
    {
        if (file.Length == 0) return (null, default, "The file is empty.");

        await using var stream = file.OpenReadStream();
        var header = new byte[16];
        var read = await stream.ReadAsync(header);
        // Check the file's actual bytes, not just the name or content type the client claims.
        var detected = Detect(header.AsSpan(0, read));
        if (detected is null) return (null, default, "Only JPEG, PNG or WebP pictures and MP4, MOV or WebM videos are allowed.");

        var (ext, type) = detected.Value;
        var limit = type == MediaType.Video ? MaxVideoBytes : MaxImageBytes;
        if (file.Length > limit)
            return (null, type, type == MediaType.Video ? "Videos must be 50 MB or smaller." : "Pictures must be 5 MB or smaller.");

        var folder = Path.Combine(Root, businessId.ToString());
        Directory.CreateDirectory(folder);
        var name = $"{Guid.NewGuid():N}{ext}";

        stream.Position = 0;
        await using (var output = File.Create(Path.Combine(folder, name)))
            await stream.CopyToAsync(output);

        return ($"{RequestPath}/{businessId}/{name}", type, null);
    }

    public void Delete(string url)
    {
        if (!url.StartsWith(RequestPath + "/", StringComparison.Ordinal)) return;
        var root = Root;
        var path = Path.GetFullPath(Path.Combine(root, url[(RequestPath.Length + 1)..]));
        if (path.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && File.Exists(path))
            File.Delete(path);
    }

    private static (string Ext, MediaType Type)? Detect(ReadOnlySpan<byte> h)
    {
        if (h.Length >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF) return (".jpg", MediaType.Image);
        if (h.Length >= 8 && h[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A })) return (".png", MediaType.Image);
        if (h.Length >= 12 && h[..4].SequenceEqual("RIFF"u8) && h[8..12].SequenceEqual("WEBP"u8)) return (".webp", MediaType.Image);
        if (h.Length >= 4 && h[..4].SequenceEqual(new byte[] { 0x1A, 0x45, 0xDF, 0xA3 })) return (".webm", MediaType.Video);
        if (h.Length >= 12 && h[4..8].SequenceEqual("ftyp"u8))
            return h[8..12].SequenceEqual("qt  "u8) ? (".mov", MediaType.Video) : (".mp4", MediaType.Video);
        return null;
    }
}
