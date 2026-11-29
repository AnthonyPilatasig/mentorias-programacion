using Mentorias.Api.Endpoints;
using Mentorias.Api.Infrastructure;
using Mentorias.Api.Realtime;
using Microsoft.Extensions.FileProviders;
using Scalar.AspNetCore;

namespace Mentorias.Api.Configuracion;

public static class Pipeline
{
    public static WebApplication UseMentoriasApi(this WebApplication app)
    {
        // Detrás del proxy de la plataforma (ASPNETCORE_FORWARDEDHEADERS_ENABLED=true) la petición llega
        // como HTTP; los encabezados X-Forwarded-* restauran el esquema HTTPS y la IP real del cliente.
        app.UseHttpLogging();
        app.UseExceptionHandler();
        if (!app.Environment.IsDevelopment()) app.UseHsts(); // el navegador recordará usar solo HTTPS
        app.UseResponseCompression();
        app.UseStatusCodePages(); // 401, 404, 405... sin cuerpo -> ProblemDetails
        app.Use(EncabezadosSeguridad);
        UseFrontend(app);
        app.UseCors();
        app.Use(VerificarOrigen(Servicios.OrigenesPermitidos(app.Configuration)));
        app.UseAuthentication();
        app.UseAuthorization();
        app.UseRateLimiter();
        app.UseOutputCache();

        app.MapOpenApi();
        app.MapScalarApiReference("/docs", o => o.WithTitle("API de Mentorías de código"));

        // Health checks: /health/live (el proceso responde) y /health (además llega a MySQL).
        // La versión permite comprobar qué commit está en producción tras desplegar o revertir.
        var version = app.Configuration["APP_VERSION"] ?? "local";
        app.MapGet("/health/live", () => Results.Ok(new { estado = "ok", version }))
            .WithTags("Salud").WithSummary("El proceso está vivo (no consulta la base de datos)");
        app.MapGet("/health", async (MentoriasDbContext db, CancellationToken ct) =>
                await db.Database.CanConnectAsync(ct)
                    ? Results.Ok(new { estado = "ok", baseDatos = "ok", version })
                    : Results.Problem("La base de datos no responde.", statusCode: StatusCodes.Status503ServiceUnavailable))
            .WithTags("Salud").WithSummary("Comprueba la conexión con MySQL");

        app.MapCatalogoEndpoints();
        app.MapReservaEndpoints();
        app.MapAdjuntoEndpoints();
        app.MapAuthEndpoints();
        app.MapHub<ReservasHub>(ReservasHub.Ruta);
        return app;
    }

    /// <summary>
    /// Sirve el sitio de frontend/ desde la misma API (mismo origen: la cookie SameSite=Strict
    /// funciona y no hace falta CORS). En Docker se copia a wwwroot; en desarrollo se lee de ../../../frontend.
    /// </summary>
    private static void UseFrontend(WebApplication app)
    {
        var ruta = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, app.Configuration["Frontend:Ruta"] ?? "wwwroot"));
        if (!Directory.Exists(ruta)) return;
        var archivos = new PhysicalFileProvider(ruta);
        app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = archivos });
        app.UseStaticFiles(new StaticFileOptions { FileProvider = archivos });
    }

    /// <summary>
    /// Defensa CSRF adicional a CORS: una petición que modifica datos y llega con un encabezado Origin
    /// solo se acepta si viene de la propia API o de un origen permitido. Los navegadores siempre envían
    /// Origin en peticiones POST/PUT/PATCH/DELETE entre sitios; curl, Postman y las pruebas no lo envían.
    /// </summary>
    private static Func<HttpContext, Func<Task>, Task> VerificarOrigen(string[] permitidos) => async (ctx, siguiente) =>
    {
        var metodo = ctx.Request.Method;
        var origen = ctx.Request.Headers.Origin.ToString();
        var seguro = HttpMethods.IsGet(metodo) || HttpMethods.IsHead(metodo) || HttpMethods.IsOptions(metodo);
        var propio = $"{ctx.Request.Scheme}://{ctx.Request.Host}";

        if (seguro || origen.Length == 0 || origen == propio || permitidos.Contains(origen, StringComparer.OrdinalIgnoreCase))
        {
            await siguiente();
            return;
        }
        await ProblemasHttp.EscribirAsync(ctx, StatusCodes.Status403Forbidden, "origen_no_permitido",
            "Esta operación no se acepta desde el sitio de origen de la petición.");
    };

    private static Task EncabezadosSeguridad(HttpContext ctx, Func<Task> siguiente)
    {
        var h = ctx.Response.Headers;
        h.XContentTypeOptions = "nosniff";
        h.XFrameOptions = "DENY";
        h["Referrer-Policy"] = "no-referrer";
        return siguiente();
    }
}
