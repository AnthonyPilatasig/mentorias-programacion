using System.Text.RegularExpressions;
using Mentorias.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using MySql.Data.MySqlClient;

namespace Mentorias.Api.Infrastructure;

/// <summary>
/// Paso previo a cada despliegue (Unidad 4): <c>dotnet Mentorias.Api.dll --migrar</c>.
/// Usa la cuenta administradora (<c>ConnectionStrings:Migraciones</c>) para aplicar migraciones y
/// asegurar el usuario de la aplicación con privilegios mínimos (solo SELECT, INSERT, UPDATE y DELETE),
/// que es el que aparece en <c>ConnectionStrings:Mentorias</c>. La API en ejecución nunca conoce
/// una cuenta capaz de crear, alterar o borrar tablas.
/// </summary>
public static partial class Migrador
{
    public const string Argumento = "--migrar";
    public const string PrivilegiosAplicacion = "SELECT, INSERT, UPDATE, DELETE";

    [GeneratedRegex("^[A-Za-z0-9_]{1,32}$")]
    private static partial Regex IdentificadorSeguro();

    public static async Task EjecutarAsync(IConfiguration config, IPasswordHasher<Mentor> hasher, ILogger logger, CancellationToken ct = default)
    {
        var cadenaApp = config.GetConnectionString("Mentorias")
            ?? throw new InvalidOperationException("Falta ConnectionStrings:Mentorias.");
        var cadenaAdmin = config.GetConnectionString("Migraciones");

        var opciones = new DbContextOptionsBuilder<MentoriasDbContext>().UseMySQL(cadenaAdmin ?? cadenaApp).Options;
        await using var db = new MentoriasDbContext(opciones);

        await MigrarConReintentosAsync(db, logger, ct);
        if (cadenaAdmin is null)
            logger.LogWarning("Sin ConnectionStrings:Migraciones: se migró con el usuario de la aplicación (solo para desarrollo).");
        else
            await AsegurarUsuarioAplicacionAsync(db, cadenaAdmin, cadenaApp, logger, ct);

        await CrearMentorAsync(db, config.GetSection("Mentor"), hasher, logger);
        logger.LogInformation("Base de datos lista.");
    }

    public static async Task MigrarConReintentosAsync(MentoriasDbContext db, ILogger logger, CancellationToken ct = default)
    {
        for (var intento = 1; ; intento++)
        {
            try
            {
                var pendientes = (await db.Database.GetPendingMigrationsAsync(ct)).ToList();
                await db.Database.MigrateAsync(ct);
                logger.LogInformation("Migraciones aplicadas: {Cantidad} ({Lista}).", pendientes.Count, string.Join(", ", pendientes));
                return;
            }
            catch (Exception ex) when (intento < 15 && ex is not InvalidOperationException)
            {
                logger.LogWarning("MySQL aún no responde (intento {Intento}): {Mensaje}", intento, ex.Message);
                await Task.Delay(TimeSpan.FromSeconds(2), ct);
            }
        }
    }

    /// <summary>Crea (o actualiza) el usuario de la aplicación y deja exactamente los privilegios mínimos.</summary>
    private static async Task AsegurarUsuarioAplicacionAsync(
        MentoriasDbContext db, string cadenaAdmin, string cadenaApp, ILogger logger, CancellationToken ct)
    {
        var admin = new MySqlConnectionStringBuilder(cadenaAdmin);
        var app = new MySqlConnectionStringBuilder(cadenaApp);
        var usuario = app.UserID;
        var baseDatos = admin.Database;

        if (string.Equals(usuario, admin.UserID, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("La API debe usar un usuario distinto al administrador de la base de datos.");
        if (!IdentificadorSeguro().IsMatch(usuario) || !IdentificadorSeguro().IsMatch(baseDatos))
            throw new InvalidOperationException("El usuario y la base de datos solo pueden tener letras, números y guion bajo.");
        if (!string.Equals(app.Database, baseDatos, StringComparison.Ordinal))
            throw new InvalidOperationException("ConnectionStrings:Mentorias y :Migraciones deben apuntar a la misma base de datos.");
        if (string.IsNullOrEmpty(app.Password) || app.Password.Length < 16)
            throw new InvalidOperationException("La contraseña del usuario de la aplicación debe tener al menos 16 caracteres.");

        // Los identificadores ya se validaron con la expresión regular; la contraseña viaja como parámetro.
        var cuenta = $"'{usuario}'@'%'";
        await EjecutarAsync(db, $"CREATE USER IF NOT EXISTS {cuenta} IDENTIFIED BY @clave", app.Password, ct);
        await EjecutarAsync(db, $"ALTER USER {cuenta} IDENTIFIED BY @clave", app.Password, ct);
        await EjecutarAsync(db, $"REVOKE ALL PRIVILEGES, GRANT OPTION FROM {cuenta}", null, ct);
        await EjecutarAsync(db, $"GRANT {PrivilegiosAplicacion} ON `{baseDatos}`.* TO {cuenta}", null, ct);
        logger.LogInformation("Usuario {Usuario} con privilegios {Privilegios} sobre {BaseDatos}.", usuario, PrivilegiosAplicacion, baseDatos);
    }

    private static async Task EjecutarAsync(MentoriasDbContext db, string sql, string? clave, CancellationToken ct)
    {
        var conexion = db.Database.GetDbConnection();
        if (conexion.State != System.Data.ConnectionState.Open) await conexion.OpenAsync(ct);
        await using var comando = conexion.CreateCommand();
        comando.CommandText = sql;
        if (clave is not null)
        {
            var parametro = comando.CreateParameter();
            parametro.ParameterName = "@clave";
            parametro.Value = clave;
            comando.Parameters.Add(parametro);
        }
        await comando.ExecuteNonQueryAsync(ct);
    }

    public static async Task CrearMentorAsync(MentoriasDbContext db, IConfigurationSection config, IPasswordHasher<Mentor> hasher, ILogger logger)
    {
        var correo = config["Correo"]?.Trim().ToLowerInvariant();
        var password = config["Password"];
        if (string.IsNullOrEmpty(correo) || string.IsNullOrEmpty(password))
        {
            logger.LogWarning("No se configuró Mentor:Correo / Mentor:Password; no se creará la cuenta del mentor.");
            return;
        }
        if (await db.Mentores.AnyAsync(m => m.Correo == correo)) return;

        var mentor = new Mentor { Correo = correo, Nombre = config["Nombre"] ?? "Mentor" };
        mentor.PasswordHash = hasher.HashPassword(mentor, password);
        db.Mentores.Add(mentor);
        await db.SaveChangesAsync();
        logger.LogInformation("Cuenta de mentor creada para {Correo}.", correo);
    }
}
