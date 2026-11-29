using Mentorias.Api.Configuracion;
using Mentorias.Api.Domain;
using Mentorias.Api.Infrastructure;
using Microsoft.AspNetCore.Identity;

var builder = WebApplication.CreateBuilder(args);

// Puerto dinámico: las plataformas (Railway, Render...) indican en PORT dónde escuchar.
if (Environment.GetEnvironmentVariable("PORT") is { Length: > 0 } puerto)
    builder.WebHost.UseUrls($"http://0.0.0.0:{puerto}");
builder.WebHost.ConfigureKestrel(o => o.AddServerHeader = false); // no revelar "Server: Kestrel"

builder.Services.AddMentoriasApi(builder.Configuration);
var app = builder.Build();

// Paso previo al despliegue: migra con la cuenta administradora y termina sin levantar el servidor.
if (args.Contains(Migrador.Argumento))
{
    await Migrador.EjecutarAsync(app.Configuration, app.Services.GetRequiredService<IPasswordHasher<Mentor>>(),
        app.Services.GetRequiredService<ILoggerFactory>().CreateLogger("Migrador"));
    return;
}

app.UseMentoriasApi();
await app.PrepararBaseDeDatosAsync();
app.Run();

// Expuesto para las pruebas de integración (WebApplicationFactory).
public partial class Program;
