using System.Net.Http.Headers;
using System.Threading.RateLimiting;

const long MaxImage = 15 * 1024 * 1024;
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddHttpClient("models", c =>
{
    c.BaseAddress = new Uri(builder.Configuration["ModelsUrl"] ?? "http://localhost:8001");
    c.Timeout = TimeSpan.FromSeconds(90); // the model container needs time to wake up
    var key = builder.Configuration["ModelsKey"];
    if (!string.IsNullOrEmpty(key)) c.DefaultRequestHeaders.Add("x-models-key", key);
});
var origins = (builder.Configuration["WebOrigins"] ?? "http://localhost:5173").Split(',');
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

// 20 card reads a minute for each visitor, so a public address cannot be flooded
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("read", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();
app.UseCors();
app.UseRateLimiter();
app.MapGet("/api/health", () => Results.Ok(new { ok = true }));
app.MapPost("/api/analyse", async (IFormFile file, IHttpClientFactory http, CancellationToken stop) =>
{
    if (file.Length > MaxImage) return Results.Problem("Image is over 15 MB", statusCode: 413);
    using var body = new MultipartFormDataContent();
    var part = new StreamContent(file.OpenReadStream());
    part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
    body.Add(part, "file", "card");
    try
    {
        using var reply = await http.CreateClient("models").PostAsync("/analyse", body, stop);
        var json = await reply.Content.ReadAsStringAsync(stop);
        return Results.Content(json, "application/json", statusCode: (int)reply.StatusCode);
    }
    catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
    {
        return Results.Problem("The card reader is not available. Try again.", statusCode: 503);
    }
}).DisableAntiforgery().RequireRateLimiting("read");
app.Run();
