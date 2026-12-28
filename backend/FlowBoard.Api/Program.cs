using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.HttpOverrides;
using FlowBoard.Api.Data;
using FlowBoard.Api.Services;
using FlowBoard.Api.Hubs;

var builder = WebApplication.CreateBuilder(args);

// Hosts such as Render/Railway/Fly inject PORT; honour it when present.
// Local development has no PORT set, so launchSettings (localhost:5000)
// keeps working exactly as before.
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Database. Connection string resolution order:
//   1. ConnectionStrings:DefaultConnection (appsettings /
//      ConnectionStrings__DefaultConnection env var)
//   2. DATABASE_URL in postgres:// URI form (Neon/Render/Railway style),
//      converted to Npgsql keyword form here.
static string? ResolveConnectionString(IConfiguration config)
{
    var configured = config.GetConnectionString("DefaultConnection");
    if (!string.IsNullOrWhiteSpace(configured)) return configured;

    var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
    if (string.IsNullOrWhiteSpace(databaseUrl)) return null;
    if (!Uri.TryCreate(databaseUrl, UriKind.Absolute, out var uri)) return databaseUrl;

    var userInfo = uri.UserInfo.Split(':', 2);
    var username = Uri.UnescapeDataString(userInfo[0]);
    var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : "";
    var database = uri.AbsolutePath.TrimStart('/');
    var sslMode = uri.Host is "localhost" or "127.0.0.1" ? "Prefer" : "Require";
    return $"Host={uri.Host};Port={(uri.Port > 0 ? uri.Port : 5432)};Database={database};" +
           $"Username={username};Password={password};SSL Mode={sslMode};Trust Server Certificate=true";
}

var connectionString = ResolveConnectionString(builder.Configuration)
    ?? throw new InvalidOperationException(
        "No database connection configured. Set ConnectionStrings:DefaultConnection " +
        "(appsettings.json locally, ConnectionStrings__DefaultConnection on a host) " +
        "or DATABASE_URL. See README 'Deployment'.");
builder.Services.AddDbContext<FlowBoardDbContext>(options =>
    options.UseNpgsql(connectionString, npgsql =>
        npgsql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(10), errorCodesToAdd: null)));

// Auth Service
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IBoardService, BoardService>();

// JWT Authentication
var jwtSettings = builder.Configuration.GetSection("Jwt");
var secretKey = jwtSettings["Secret"]
    ?? throw new InvalidOperationException(
        "Jwt:Secret is not configured. Set it in appsettings.json locally or via the Jwt__Secret environment variable on a host (see README).");
if (Encoding.UTF8.GetByteCount(secretKey) < 32)
{
    throw new InvalidOperationException(
        "Jwt:Secret is too short: HMAC-SHA256 needs at least 32 characters. Use a long random value.");
}
var key = Encoding.UTF8.GetBytes(secretKey);

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings["Issuer"] ?? "FlowBoardApi",
        ValidAudience = jwtSettings["Audience"] ?? "FlowBoardClient",
        IssuerSigningKey = new SymmetricSecurityKey(key)
    };

    // Allow SignalR to receive token via query string
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;
            if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/board"))
            {
                context.Token = accessToken;
            }
            return Task.CompletedTask;
        }
    };
});

// SignalR
builder.Services.AddSignalR();

// CORS for the Angular frontend. Allowed origins come from configuration
// so the deployed Vercel origin (and its preview deployments) can be added
// without a code change:
//   appsettings:  "Cors": { "AllowedOrigins": ["https://your-app.vercel.app"] }
//   environment:  CORS_ALLOWED_ORIGINS="https://your-app.vercel.app,https://*.vercel.app"
// An entry like "https://*.vercel.app" matches any subdomain (preview URLs).
// Local dev origins are always allowed.
var corsOrigins = new List<string> { "http://localhost:4200", "http://localhost:4201" };
corsOrigins.AddRange(builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>());
var corsEnv = Environment.GetEnvironmentVariable("CORS_ALLOWED_ORIGINS");
if (!string.IsNullOrWhiteSpace(corsEnv))
{
    corsOrigins.AddRange(corsEnv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
}
var exactOrigins = corsOrigins.Where(o => !o.Contains("*")).ToHashSet(StringComparer.OrdinalIgnoreCase);
var wildcardSuffixes = corsOrigins
    .Where(o => o.Contains("*."))
    .Select(o => o[(o.IndexOf("*.", StringComparison.Ordinal) + 1)..]) // ".vercel.app"
    .ToList();

builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
              {
                  if (exactOrigins.Contains(origin)) return true;
                  if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri)) return false;
                  return wildcardSuffixes.Any(suffix =>
                      uri.Host.EndsWith(suffix, StringComparison.OrdinalIgnoreCase));
              })
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Behind a TLS-terminating proxy (Render/Railway/Fly/Vercel rewrites) the
// original scheme/host arrive in X-Forwarded-* headers; honour them so
// HTTPS redirection and SignalR wss:// upgrades behave correctly.
app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});

app.UseHttpsRedirection();

app.UseCors("CorsPolicy");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<BoardHub>("/hubs/board");

// Health probe for the hosting platform / uptime checks. Reports database
// reachability too, since startup seeding failures are only logged.
app.MapGet("/health", async (FlowBoardDbContext db) =>
{
    var databaseOk = await db.Database.CanConnectAsync();
    var payload = new { status = databaseOk ? "ok" : "degraded", database = databaseOk, utc = DateTime.UtcNow };
    return databaseOk ? Results.Ok(payload) : Results.Json(payload, statusCode: StatusCodes.Status503ServiceUnavailable);
});
app.MapGet("/", () => Results.Ok(new { name = "FlowBoard API", health = "/health", hub = "/hubs/board" }));

// Ensure database migration and seeding
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<FlowBoardDbContext>();
    try
    {
        db.Database.EnsureCreated();
        // EnsureCreated never alters an existing database, so create tables
        // added after first launch explicitly (idempotent).
        db.Database.ExecuteSqlRaw(@"
            CREATE TABLE IF NOT EXISTS ""BoardMessages"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""BoardId"" uuid NOT NULL REFERENCES ""Boards"" (""Id"") ON DELETE CASCADE,
                ""UserId"" uuid NOT NULL REFERENCES ""Users"" (""Id"") ON DELETE CASCADE,
                ""Text"" text NOT NULL,
                ""CreatedAt"" timestamp with time zone NOT NULL
            );
            CREATE INDEX IF NOT EXISTS ""IX_BoardMessages_BoardId_CreatedAt""
                ON ""BoardMessages"" (""BoardId"", ""CreatedAt"");
        ");
        // Profile/customize columns added after first launch. On a fresh
        // database EnsureCreated already created them from the model, so
        // every statement here is a no-op; on an existing database the
        // defaults backfill current rows.
        db.Database.ExecuteSqlRaw(@"
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""Bio"" text;
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""JobTitle"" text;
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""Location"" text;
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""AvatarColor"" text NOT NULL DEFAULT '#4f46e5';
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""AvatarImage"" text;
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""Theme"" text NOT NULL DEFAULT 'system';
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""AccentColor"" text NOT NULL DEFAULT '#4f46e5';
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""EmailNotifications"" boolean NOT NULL DEFAULT true;
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""ChatNotifications"" boolean NOT NULL DEFAULT true;
            ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""UpdatedAt"" timestamp with time zone NOT NULL DEFAULT now();
        ");
        // Task attachments: bytes in Postgres (host disk is ephemeral).
        // The Attachments table may already exist from the original model
        // (FileUrl only), so create-if-missing then add columns.
        db.Database.ExecuteSqlRaw(@"
            CREATE TABLE IF NOT EXISTS ""Attachments"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""CardId"" uuid NOT NULL REFERENCES ""Cards"" (""Id"") ON DELETE CASCADE,
                ""FileName"" text NOT NULL,
                ""FileUrl"" text NOT NULL DEFAULT '',
                ""ContentType"" text NOT NULL DEFAULT 'application/octet-stream',
                ""SizeBytes"" bigint NOT NULL DEFAULT 0,
                ""Data"" bytea,
                ""Caption"" text,
                ""UploadedById"" uuid NOT NULL REFERENCES ""Users"" (""Id""),
                ""CreatedAt"" timestamp with time zone NOT NULL
            );
            ALTER TABLE ""Attachments"" ADD COLUMN IF NOT EXISTS ""ContentType"" text NOT NULL DEFAULT 'application/octet-stream';
            ALTER TABLE ""Attachments"" ADD COLUMN IF NOT EXISTS ""SizeBytes"" bigint NOT NULL DEFAULT 0;
            ALTER TABLE ""Attachments"" ADD COLUMN IF NOT EXISTS ""Data"" bytea;
            ALTER TABLE ""Attachments"" ADD COLUMN IF NOT EXISTS ""Caption"" text;
            CREATE INDEX IF NOT EXISTS ""IX_Attachments_CardId_CreatedAt""
                ON ""Attachments"" (""CardId"", ""CreatedAt"");
        ");
        // Manager approval workflow columns + backfill: cards already in a
        // Done-like list before this feature count as Approved (their
        // SubmittedAt/ReviewedAt are null, which distinguishes them from
        // genuinely pending submissions on later restarts).
        db.Database.ExecuteSqlRaw(@"
            ALTER TABLE ""Cards"" ADD COLUMN IF NOT EXISTS ""ApprovalStatus"" integer NOT NULL DEFAULT 0;
            ALTER TABLE ""Cards"" ADD COLUMN IF NOT EXISTS ""SubmittedById"" uuid;
            ALTER TABLE ""Cards"" ADD COLUMN IF NOT EXISTS ""SubmittedAt"" timestamp with time zone;
            ALTER TABLE ""Cards"" ADD COLUMN IF NOT EXISTS ""ReviewedById"" uuid;
            ALTER TABLE ""Cards"" ADD COLUMN IF NOT EXISTS ""ReviewedAt"" timestamp with time zone;
            ALTER TABLE ""Cards"" ADD COLUMN IF NOT EXISTS ""ReviewNote"" text;
            UPDATE ""Cards"" c SET ""ApprovalStatus"" = 2
            FROM ""BoardLists"" l
            WHERE c.""ListId"" = l.""Id"" AND c.""ApprovalStatus"" = 0
              AND c.""SubmittedAt"" IS NULL AND c.""ReviewedAt"" IS NULL
              AND (lower(l.""Title"") LIKE '%done%' OR lower(l.""Title"") LIKE '%complete%'
                   OR lower(l.""Title"") LIKE '%finished%');
        ");
        DbSeeder.SeedData(db);
    }
    catch (Exception ex)
    {
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "An error occurred while creating/seeding the database.");
    }
}

app.Run();
