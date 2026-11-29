using Mentorias.Api.Domain;
using Mentorias.Api.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using MySql.Data.MySqlClient;
using Testcontainers.MySql;

namespace Mentorias.Api.Tests.Integracion;

/// <summary>
/// Unidad 4: el paso previo al despliegue (--migrar) usa la cuenta administradora y deja a la API
/// con un usuario que puede leer y escribir datos, pero no crear, alterar ni borrar tablas.
/// </summary>
public sealed class MinimoPrivilegioTests : IAsyncLifetime
{
    private const string UsuarioApp = "mentorias_app";
    private const string ClaveApp = "Clave'De\"Prueba;2026_larga"; // comillas y ; para probar el escape

    private readonly MySqlContainer _mysql = new MySqlBuilder("mysql:8.4")
        .WithUsername("root").WithPassword("raiz_pruebas").WithDatabase("railway").Build();

    public Task InitializeAsync() => _mysql.StartAsync();
    public Task DisposeAsync() => _mysql.DisposeAsync().AsTask();

    private string CadenaApp => new MySqlConnectionStringBuilder(_mysql.GetConnectionString())
    {
        UserID = UsuarioApp,
        Password = ClaveApp,
    }.ConnectionString;

    private async Task MigrarAsync()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Migraciones"] = _mysql.GetConnectionString(),
            ["ConnectionStrings:Mentorias"] = CadenaApp,
            ["Mentor:Correo"] = "mentor@pruebas.dev",
            ["Mentor:Password"] = "Clave#Pruebas2026",
        }).Build();
        await Migrador.EjecutarAsync(config, new PasswordHasher<Mentor>(), NullLogger.Instance);
    }

    [Fact]
    public async Task UsuarioDeLaApi_soloTienePrivilegiosDeDatos()
    {
        await MigrarAsync();
        await MigrarAsync(); // idempotente: se ejecuta antes de cada despliegue

        await using var conexion = new MySqlConnection(CadenaApp);
        await conexion.OpenAsync();

        Assert.Equal(6L, Convert.ToInt64(await Comando(conexion, "SELECT COUNT(*) FROM Mentorias").ExecuteScalarAsync()));
        Assert.Equal(1L, Convert.ToInt64(await Comando(conexion, "SELECT COUNT(*) FROM Mentores").ExecuteScalarAsync()));
        await Comando(conexion, "UPDATE Mentorias SET Titulo = Titulo WHERE Id = 1").ExecuteNonQueryAsync();

        foreach (var ddl in new[]
                 {
                     "CREATE TABLE Intrusa (Id INT)",
                     "DROP TABLE Reservas",
                     "ALTER TABLE Mentorias ADD COLUMN X INT",
                     "CREATE USER 'otro'@'%' IDENTIFIED BY 'x'",
                 })
        {
            var error = await Assert.ThrowsAsync<MySqlException>(() => Comando(conexion, ddl).ExecuteNonQueryAsync());
            Assert.Contains("denied", error.Message, StringComparison.OrdinalIgnoreCase);
        }

        var permisos = await Comando(conexion, "SHOW GRANTS").ExecuteReaderAsync();
        var lista = new List<string>();
        while (await permisos.ReadAsync()) lista.Add(permisos.GetString(0));
        Assert.Contains(lista, p => p.Contains("GRANT SELECT, INSERT, UPDATE, DELETE ON `railway`.*"));
    }

    [Fact]
    public async Task Migrador_rechazaQueLaApiUseElAdministrador()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Migraciones"] = _mysql.GetConnectionString(),
            ["ConnectionStrings:Mentorias"] = _mysql.GetConnectionString(),
        }).Build();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            Migrador.EjecutarAsync(config, new PasswordHasher<Mentor>(), NullLogger.Instance));
    }

    private static MySqlCommand Comando(MySqlConnection conexion, string sql) => new(sql, conexion);
}
