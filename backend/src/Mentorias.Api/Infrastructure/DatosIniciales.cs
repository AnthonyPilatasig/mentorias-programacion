using Mentorias.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Mentorias.Api.Infrastructure;

public static class DatosIniciales
{
    /// <summary>Las mismas seis mentorías que muestra el sitio de la Unidad 1.</summary>
    public static readonly Mentoria[] Mentorias =
    [
        new() { Id = 1, Slug = "logica-algoritmos", Categoria = "fundamentos", DuracionMinutos = 60, Titulo = "Lógica y algoritmos",
            Descripcion = "Del enunciado al pseudocódigo y a la prueba de escritorio, con ejercicios de condicionales y ciclos." },
        new() { Id = 2, Slug = "java-desde-cero", Categoria = "java", DuracionMinutos = 60, Titulo = "Java desde cero",
            Descripcion = "Variables, métodos, arreglos y manejo de entradas para escribir programas que compilan a la primera." },
        new() { Id = 3, Slug = "poo", Categoria = "java", DuracionMinutos = 90, Titulo = "Programación orientada a objetos",
            Descripcion = "Clases, herencia, polimorfismo e interfaces explicados con ejemplos que puedes ejecutar." },
        new() { Id = 4, Slug = "html-css-js", Categoria = "web", DuracionMinutos = 60, Titulo = "HTML, CSS y JavaScript",
            Descripcion = "Páginas semánticas, diseño responsivo y accesible, e interacciones sin dependencias innecesarias." },
        new() { Id = 5, Slug = "sql-modelado", Categoria = "datos", DuracionMinutos = 90, Titulo = "SQL y modelado de datos",
            Descripcion = "Tablas, relaciones y consultas para diseñar una base de datos que no se rompa al crecer." },
        new() { Id = 6, Slug = "proyecto-java", Categoria = "java", DuracionMinutos = 90, Titulo = "Proyecto final en Java",
            Descripcion = "Estructura, organización en paquetes y revisión de código de tu proyecto de fin de ciclo." },
    ];

    /// <summary>
    /// Desarrollo y pruebas: migra al arrancar y crea el mentor configurado. En producción se desactiva
    /// (BaseDatos:MigrarAlIniciar=false) y lo hace el paso previo al despliegue (<see cref="Migrador"/>).
    /// </summary>
    public static async Task PrepararBaseDeDatosAsync(this WebApplication app)
    {
        if (!app.Configuration.GetValue("BaseDatos:MigrarAlIniciar", true)) return;

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<MentoriasDbContext>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<MentoriasDbContext>>();
        await Migrador.MigrarConReintentosAsync(db, logger);
        await Migrador.CrearMentorAsync(db, app.Configuration.GetSection("Mentor"),
            scope.ServiceProvider.GetRequiredService<IPasswordHasher<Mentor>>(), logger);
    }
}
