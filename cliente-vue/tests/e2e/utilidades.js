// Ayudas compartidas por las pruebas de punta a punta.
export const MENTOR = { correo: 'mentor@mentorias.dev', password: 'Mentor#2026' };

/** Abre una ruta del router con hash: ir(page, '/mentorias'). */
export const ir = (page, ruta) => page.goto(`./#${ruta}`);

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' });

/** Primer día con sesiones desde mañana (salta domingos), igual que la fecha por defecto del formulario. */
export function primeraFecha() {
  for (let d = 1; d <= 7; d++) {
    const fecha = fmt.format(new Date(Date.now() + d * 864e5));
    if (new Date(`${fecha}T12:00:00Z`).getUTCDay() !== 0) return fecha;
  }
  throw new Error('sin fecha');
}

/**
 * Primer horario libre de una mentoría consultado a la API real. Recorre los próximos días
 * porque la base de datos conserva las reservas de corridas anteriores.
 * @returns {Promise<{ fecha: string, inicio: string }>}
 */
export async function horarioLibre(request, mentoriaId) {
  for (let d = 1; d <= 45; d++) {
    const fecha = fmt.format(new Date(Date.now() + d * 864e5));
    if (new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0) continue;
    const r = await request.get(`/api/horarios?fecha=${fecha}&mentoriaId=${mentoriaId}`);
    const libre = (await r.json()).horarios.find((h) => h.disponible);
    if (libre) return { fecha, inicio: libre.inicio };
  }
  throw new Error('No quedan horarios libres en los próximos 45 días');
}

/** Abre el formulario en la mentoría y el día indicados y espera los horarios. */
export async function abrirFormulario(page, mentoriaId, fecha) {
  await ir(page, `/reservar?mentoria=${mentoriaId}`);
  await page.getByLabel('Día').fill(fecha);
  await page.locator('.horario').first().waitFor();
}

/** Crea una reserva directamente en la API (para preparar datos o simular a otra persona). */
export async function crearReserva(request, { mentoriaId = 1, inicio, nombre = 'Prueba Automatizada' } = {}) {
  const r = await request.post('/api/reservas', {
    data: { mentoriaId, nombre, correo: 'prueba@correo.com', nivel: 'inicial', mensaje: 'Creada por Playwright', inicio },
  });
  if (r.status() !== 201) throw new Error(`POST /api/reservas -> ${r.status()} ${await r.text()}`);
  return r.json();
}

export async function ingresarComoMentor(page) {
  await ir(page, '/ingresar');
  await page.getByLabel('Correo').fill(MENTOR.correo);
  await page.getByLabel('Contraseña').fill(MENTOR.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.getByRole('heading', { level: 1, name: 'Reservas' }).waitFor();
}
