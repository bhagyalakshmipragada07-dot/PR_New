namespace MultiMart.Api.Services;

/// <summary>Stores product images on local disk under the uploads folder, served at /uploads.</summary>
public sealed class ImageStorage(IConfiguration config, IWebHostEnvironment env)
{
    public const long MaxBytes = 5 * 1024 * 1024;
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

    /// <summary>Saves an uploaded image and returns its URL path, or an error message.</summary>
    public async Task<(string? Url, string? Error)> SaveAsync(int businessId, IFormFile file)
    {
        if (file.Length == 0) return (null, "The file is empty.");
        if (file.Length > MaxBytes) return (null, "Images must be 5 MB or smaller.");

        await using var stream = file.OpenReadStream();
        var header = new byte[12];
        var read = await stream.ReadAsync(header);
        // Check the file's actual bytes, not just the name or content type the client claims.
        var ext = DetectImageType(header.AsSpan(0, read));
        if (ext is null) return (null, "Only JPEG, PNG and WebP images are allowed.");

        var folder = Path.Combine(Root, businessId.ToString());
        Directory.CreateDirectory(folder);
        var name = $"{Guid.NewGuid():N}{ext}";

        stream.Position = 0;
        await using (var output = File.Create(Path.Combine(folder, name)))
            await stream.CopyToAsync(output);

        return ($"{RequestPath}/{businessId}/{name}", null);
    }

    public void Delete(string url)
    {
        if (!url.StartsWith(RequestPath + "/", StringComparison.Ordinal)) return;
        var root = Root;
        var path = Path.GetFullPath(Path.Combine(root, url[(RequestPath.Length + 1)..]));
        if (path.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && File.Exists(path))
            File.Delete(path);
    }

    private static string? DetectImageType(ReadOnlySpan<byte> h)
    {
        if (h.Length >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF) return ".jpg";
        if (h.Length >= 8 && h[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A })) return ".png";
        if (h.Length >= 12 && h[..4].SequenceEqual("RIFF"u8) && h[8..12].SequenceEqual("WEBP"u8)) return ".webp";
        return null;
    }
}
