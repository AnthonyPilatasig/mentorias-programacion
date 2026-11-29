using System.Net;
using System.Net.Http.Json;
using Mentorias.Api.Contracts;
using Microsoft.AspNetCore.Mvc.Testing;
using static Mentorias.Api.Tests.Integracion.ApiFixture;

namespace Mentorias.Api.Tests.Integracion;

/// <summary>Unidad 4: configuración de producción (CORS, cookies entre sitios, health check, rendimiento).</summary>
[Collection(ApiCollection.Nombre)]
public class ProduccionTests(ApiFixture api)
{
    private const string OrigenPermitido = "https://anthonypilatasig.github.io";

    [Fact]
    public async Task HealthCheck_informaBaseDeDatosYVersion()
    {
        var cliente = api.ClienteAnonimo();

        var salud = await cliente.GetFromJsonAsync<Dictionary<string, string>>("/health");
        Assert.Equal("ok", salud!["estado"]);
        Assert.Equal("ok", salud["baseDatos"]);
        Assert.False(string.IsNullOrEmpty(salud["version"]));

        var vivo = await cliente.GetAsync("/health/live");
        Assert.Equal(HttpStatusCode.OK, vivo.StatusCode);
    }

    [Fact]
    public async Task Cors_preflightDeOrigenPermitido_aceptaCredencialesYEncabezados()
    {
        var peticion = new HttpRequestMessage(HttpMethod.Options, "/api/reservas/1/estado");
        peticion.Headers.Add("Origin", OrigenPermitido);
        peticion.Headers.Add("Access-Control-Request-Method", "PATCH");
        peticion.Headers.Add("Access-Control-Request-Headers", "content-type,if-match");

        var respuesta = await api.ClienteAnonimo().SendAsync(peticion);

        Assert.Equal(HttpStatusCode.NoContent, respuesta.StatusCode);
        Assert.Equal(OrigenPermitido, respuesta.Headers.GetValues("Access-Control-Allow-Origin").Single());
        Assert.Equal("true", respuesta.Headers.GetValues("Access-Control-Allow-Credentials").Single());
        Assert.Contains("PATCH", respuesta.Headers.GetValues("Access-Control-Allow-Methods").Single());
    }

    [Fact]
    public async Task Cors_origenNoPermitido_noRecibeEncabezadosCors()
    {
        var peticion = new HttpRequestMessage(HttpMethod.Get, "/api/mentorias");
        peticion.Headers.Add("Origin", "https://sitio-malicioso.example");

        var respuesta = await api.ClienteAnonimo().SendAsync(peticion);

        Assert.False(respuesta.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task Escritura_desdeOrigenNoPermitido_esRechazada()
    {
        var cliente = api.ClienteAnonimo();
        var peticion = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new LoginRequest(CorreoMentor, PasswordMentor)),
        };
        peticion.Headers.Add("Origin", "https://sitio-malicioso.example");

        await Problema(await cliente.SendAsync(peticion), HttpStatusCode.Forbidden, "origen_no_permitido");

        var permitida = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new LoginRequest(CorreoMentor, PasswordMentor)),
        };
        permitida.Headers.Add("Origin", OrigenPermitido);
        Assert.Equal(HttpStatusCode.OK, (await cliente.SendAsync(permitida)).StatusCode);
    }

    [Fact]
    public async Task SesionEntreSitios_emiteCookieNoneSecurePartitioned()
    {
        await using var produccion = api.Factory.WithWebHostBuilder(b => b.UseSetting("Sesion:EntreSitios", "true"));
        var cliente = produccion.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false,
            BaseAddress = new Uri("https://localhost"),
        });

        var respuesta = await cliente.PostAsJsonAsync("/api/auth/login", new LoginRequest(CorreoMentor, PasswordMentor));

        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        var cookie = respuesta.Headers.GetValues("Set-Cookie").Single().ToLowerInvariant();
        Assert.Contains("samesite=none", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("partitioned", cookie);
        Assert.Contains("httponly", cookie);
    }

    [Fact]
    public async Task Catalogo_seComprimeYSeCachea()
    {
        var peticion = new HttpRequestMessage(HttpMethod.Get, "/api/mentorias");
        peticion.Headers.Add("Accept-Encoding", "br");

        var respuesta = await api.ClienteAnonimo().SendAsync(peticion);

        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        Assert.Contains("br", respuesta.Content.Headers.ContentEncoding);
        Assert.Equal("public, max-age=60", respuesta.Headers.CacheControl?.ToString());
    }
}
