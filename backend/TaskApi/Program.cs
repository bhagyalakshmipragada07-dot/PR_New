using System.Collections.Concurrent;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddSingleton<TaskStore>();

// Allow the Ionic/Angular dev server and Capacitor apps to call the API.
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy
        .WithOrigins(
            "http://localhost:4200",   // ng serve
            "http://localhost:8100",   // ionic serve
            "capacitor://localhost",   // iOS app
            "http://localhost",        // Android app
            "https://localhost")
        .AllowAnyHeader()
        .AllowAnyMethod());
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();

var tasks = app.MapGroup("/api/tasks");

tasks.MapGet("/", (TaskStore store) => store.GetAll());

tasks.MapGet("/{id:int}", (int id, TaskStore store) =>
    store.Get(id) is { } item ? Results.Ok(item) : Results.NotFound());

tasks.MapPost("/", (CreateTaskRequest request, TaskStore store) =>
{
    if (string.IsNullOrWhiteSpace(request.Title))
        return Results.BadRequest(new { error = "Title is required." });

    var item = store.Add(request.Title.Trim());
    return Results.Created($"/api/tasks/{item.Id}", item);
});

tasks.MapPut("/{id:int}", (int id, UpdateTaskRequest request, TaskStore store) =>
{
    if (request.Title is not null && string.IsNullOrWhiteSpace(request.Title))
        return Results.BadRequest(new { error = "Title cannot be empty." });

    return store.Update(id, request.Title?.Trim(), request.IsDone) is { } item
        ? Results.Ok(item)
        : Results.NotFound();
});

tasks.MapDelete("/{id:int}", (int id, TaskStore store) =>
    store.Delete(id) ? Results.NoContent() : Results.NotFound());

app.Run();

record TaskItem(int Id, string Title, bool IsDone, DateTime CreatedAt);
record CreateTaskRequest(string Title);
record UpdateTaskRequest(string? Title, bool? IsDone);

/// <summary>In-memory task storage. Data resets when the API restarts.</summary>
class TaskStore
{
    private readonly ConcurrentDictionary<int, TaskItem> _items = new();
    private int _nextId;

    public TaskStore()
    {
        Add("Welcome! Tap a task to mark it done");
        Add("Swipe left on a task to delete it");
    }

    public IEnumerable<TaskItem> GetAll() => _items.Values.OrderBy(t => t.Id);

    public TaskItem? Get(int id) => _items.GetValueOrDefault(id);

    public TaskItem Add(string title)
    {
        var item = new TaskItem(Interlocked.Increment(ref _nextId), title, false, DateTime.UtcNow);
        _items[item.Id] = item;
        return item;
    }

    public TaskItem? Update(int id, string? title, bool? isDone)
    {
        while (_items.TryGetValue(id, out var existing))
        {
            var updated = existing with
            {
                Title = title ?? existing.Title,
                IsDone = isDone ?? existing.IsDone
            };
            if (_items.TryUpdate(id, updated, existing)) return updated;
        }
        return null;
    }

    public bool Delete(int id) => _items.TryRemove(id, out _);
}
