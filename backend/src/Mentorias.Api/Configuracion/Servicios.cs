using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Mentorias.Api.Application;
using Mentorias.Api.Domain;
using Mentorias.Api.Endpoints;
using Mentorias.Api.Infrastructure;
using Mentorias.Api.Realtime;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpLogging;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi;
using MySql.EntityFrameworkCore.Extensions;

namespace Mentorias.Api.Configuracion;

public static class Politicas
{
    public const string Mentor = "Mentor";
    public const string LimiteReservas = "limite-reservas";
    public const string LimiteLogin = "limite-login";
    public const string CacheCatalogo = "cache-catalogo";
}

public static class Servicios
{
    public static IServiceCollection AddMentoriasApi(this IServiceCollection services, IConfiguration config)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddMemoryCache();
        // Las claves que cifran la cookie se guardan en MySQL: sobreviven a cada despliegue y el
        // contenedor no necesita disco persistente (Unidad 4).
        services.AddDataProtection()
            .SetApplicationName("mentorias-api")
            .PersistKeysToDbContext<MentoriasDbContext>();

        services.AddDbContext<MentoriasDbContext>(o => o.UseMySQL(
            config.GetConnectionString("Mentorias")
            ?? throw new InvalidOperationException("Falta la cadena de conexión ConnectionStrings:Mentorias.")));

        services.ConfigureHttpJsonOptions(o => ConfigurarJson(o.SerializerOptions));
        // Los errores de lectura (JSON mal formado, tipos incorrectos) pasan por el manejador
        // de excepciones para responder siempre con el mismo formato.
        services.Configure<RouteHandlerOptions>(o => o.ThrowOnBadRequest = true);
        services.AddProblemDetails(o => o.CustomizeProblemDetails = ProblemasHttp.Personalizar);
        services.AddExceptionHandler<ManejadorExcepciones>();

        AddSesiones(services, config);
        AddLimites(services, config);

        // Orígenes permitidos por entorno (Cors__Origenes__N). Con credenciales porque el front-end
        // publicado (Netlify) y la API (Railway) están en sitios distintos y la sesión viaja en una cookie.
        services.AddCors(o => o.AddDefaultPolicy(p => p
            .WithOrigins(OrigenesPermitidos(config))
            .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE")
            .WithHeaders("Content-Type", "Accept", "If-Match")
            .WithExposedHeaders("ETag", "Location", "Retry-After")
            .AllowCredentials()
            .SetPreflightMaxAge(TimeSpan.FromMinutes(10))));

        // Rendimiento (hallazgos de la prueba de carga): compresión y caché del catálogo público.
        services.AddResponseCompression(o =>
        {
            o.EnableForHttps = true; // las respuestas comprimidas no mezclan secretos con datos del usuario (BREACH)
            o.Providers.Add<BrotliCompressionProvider>();
            o.Providers.Add<GzipCompressionProvider>();
            o.MimeTypes = ResponseCompressionDefaults.MimeTypes.Concat(["application/problem+json"]);
        });
        services.Configure<BrotliCompressionProviderOptions>(o => o.Level = CompressionLevel.Fastest);
        services.Configure<GzipCompressionProviderOptions>(o => o.Level = CompressionLevel.Fastest);
        services.AddOutputCache(o => o.AddPolicy(Politicas.CacheCatalogo, p => p
            .Expire(TimeSpan.FromSeconds(60))
            .SetVaryByHeader("Origin"))); // cada origen recibe su propio Access-Control-Allow-Origin

        // Logs de acceso: método, ruta, estado y duración (sin encabezados, cuerpos ni cookies).
        services.AddHttpLogging(o =>
        {
            o.LoggingFields = HttpLoggingFields.RequestMethod | HttpLoggingFields.RequestPath |
                              HttpLoggingFields.ResponseStatusCode | HttpLoggingFields.Duration;
            o.CombineLogs = true;
        });

        services.AddSignalR().AddJsonProtocol(o => ConfigurarJson(o.PayloadSerializerOptions));
        services.AddOpenApi(o => o.AddDocumentTransformer((doc, _, _) =>
        {
            doc.Info = new OpenApiInfo
            {
                Title = "API de Mentorías de código",
                Version = "v1",
                Description = "Reservas de mentorías con persistencia en MySQL, sesiones del mentor, adjuntos y " +
                              "notificaciones en tiempo real (SignalR en /hubs/reservas). Errores en formato RFC 9457.",
            };
            return Task.CompletedTask;
        }));

        services.AddScoped<IAlmacenArchivos, AlmacenArchivosMySql>();
        services.AddSingleton<IPasswordHasher<Mentor>, PasswordHasher<Mentor>>();
        services.AddScoped<INotificadorReservas, NotificadorSignalR>();
        services.AddScoped<CatalogoService>();
        services.AddScoped<ReservaService>();
        services.AddScoped<AdjuntoService>();
        services.AddScoped<AuthService>();
        return services;
    }

    public static void ConfigurarJson(JsonSerializerOptions o)
    {
        o.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
        o.DefaultIgnoreCondition = JsonIgnoreCondition.Never;
    }

    public static string[] OrigenesPermitidos(IConfiguration config) =>
        config.GetSection("Cors:Origenes").Get<string[]>()?.Where(o => !string.IsNullOrWhiteSpace(o)).ToArray() ?? [];

    private static void AddSesiones(IServiceCollection services, IConfiguration config)
    {
        // Sesion:EntreSitios=true en producción: el front-end (Netlify) y la API (Railway) son sitios
        // distintos, así que la cookie necesita SameSite=None + Secure. Además va "Partitioned" (CHIPS):
        // el navegador solo la envía cuando la página principal es el front-end donde se inició sesión.
        var entreSitios = config.GetValue("Sesion:EntreSitios", false);
        services.AddSingleton<AlmacenSesiones>();
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
        {
            o.Cookie.Name = "mentorias.sesion";
            o.Cookie.HttpOnly = true;                       // inaccesible desde JavaScript
            o.Cookie.SameSite = entreSitios ? SameSiteMode.None : SameSiteMode.Strict; // Strict: no viaja desde otros sitios
            o.Cookie.SecurePolicy = entreSitios ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
            if (entreSitios) o.Cookie.Extensions.Add("Partitioned");
            o.ExpireTimeSpan = TimeSpan.FromHours(2);
            o.SlidingExpiration = true;
            // En una API no se redirige a una página de login: se responde 401/403.
            o.Events.OnRedirectToLogin = ctx => ResponderSinRedireccion(ctx.Response, StatusCodes.Status401Unauthorized);
            o.Events.OnRedirectToAccessDenied = ctx => ResponderSinRedireccion(ctx.Response, StatusCodes.Status403Forbidden);
        });
        services.AddOptions<CookieAuthenticationOptions>(CookieAuthenticationDefaults.AuthenticationScheme)
            .Configure<AlmacenSesiones>((o, almacen) => o.SessionStore = almacen);

        services.AddAuthorizationBuilder()
            .AddPolicy(Politicas.Mentor, p => p.RequireAuthenticatedUser().RequireRole(Mapeos.RolMentor));
    }

    private static Task ResponderSinRedireccion(HttpResponse response, int status)
    {
        response.StatusCode = status;
        return Task.CompletedTask;
    }

    private static void AddLimites(IServiceCollection services, IConfiguration config)
    {
        var reservasPorMinuto = config.GetValue("Limites:ReservasPorMinuto", 10);
        var loginPorMinuto = config.GetValue("Limites:LoginPorMinuto", 10);

        services.AddRateLimiter(o =>
        {
            o.OnRejected = async (ctx, _) =>
            {
                if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var espera))
                    ctx.HttpContext.Response.Headers.RetryAfter = Math.Ceiling(espera.TotalSeconds).ToString();
                await ProblemasHttp.EscribirAsync(ctx.HttpContext, StatusCodes.Status429TooManyRequests,
                    "demasiadas_peticiones", "Hiciste demasiadas peticiones seguidas. Espera un momento y vuelve a intentarlo.");
            };
            o.AddPolicy(Politicas.LimiteReservas, ctx => PorIp(ctx, reservasPorMinuto));
            o.AddPolicy(Politicas.LimiteLogin, ctx => PorIp(ctx, loginPorMinuto));
        });
    }

    private static RateLimitPartition<string> PorIp(HttpContext ctx, int porMinuto) =>
        RateLimitPartition.GetFixedWindowLimiter(
            ctx.Connection.RemoteIpAddress?.ToString() ?? "local",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = porMinuto, Window = TimeSpan.FromMinutes(1) });
}
