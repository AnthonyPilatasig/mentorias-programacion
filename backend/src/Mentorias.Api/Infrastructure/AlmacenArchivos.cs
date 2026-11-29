using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;

namespace Mentorias.Api.Infrastructure;

/// <summary>Bytes de un adjunto, en su propia tabla para que listar adjuntos nunca cargue el contenido.</summary>
public sealed class ContenidoAdjunto
{
    public Guid Id { get; set; }
    public required byte[] Datos { get; set; }
}

public interface IAlmacenArchivos
{
    /// <summary>
    /// Prepara el contenido para guardarse junto con el adjunto (mismo SaveChanges, misma transacción)
    /// y devuelve su hash SHA-256 en hexadecimal.
    /// </summary>
    Task<string> GuardarAsync(Guid id, Stream contenido, CancellationToken ct);
    Task<Stream?> AbrirAsync(Guid id, CancellationToken ct);
}

/// <summary>
/// Unidad 4: los adjuntos (máx. 2 MB) se guardan en MySQL y no en el disco del contenedor.
/// Así la API no tiene estado local: se puede reemplazar o revertir un despliegue sin perder
/// archivos, y el respaldo de la base de datos cubre todos los datos de la aplicación.
/// Al borrar un adjunto, la clave foránea en cascada borra también su contenido.
/// </summary>
public sealed class AlmacenArchivosMySql(MentoriasDbContext db) : IAlmacenArchivos
{
    public async Task<string> GuardarAsync(Guid id, Stream contenido, CancellationToken ct)
    {
        using var memoria = new MemoryStream();
        await contenido.CopyToAsync(memoria, ct);
        var datos = memoria.ToArray();
        db.Contenidos.Add(new ContenidoAdjunto { Id = id, Datos = datos });
        return Convert.ToHexStringLower(SHA256.HashData(datos));
    }

    public async Task<Stream?> AbrirAsync(Guid id, CancellationToken ct)
    {
        var datos = await db.Contenidos.AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => c.Datos)
            .FirstOrDefaultAsync(ct);
        return datos is null ? null : new MemoryStream(datos, writable: false);
    }
}
