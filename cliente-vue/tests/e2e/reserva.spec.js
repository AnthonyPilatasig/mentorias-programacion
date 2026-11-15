import { expect, test } from '@playwright/test';
import { abrirFormulario, crearReserva, horarioLibre, ir } from './utilidades.js';

const horaDe = (iso) =>
  new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Guayaquil' })
    .format(new Date(iso));

/** Tras reservar, el horario aparece tachado; si era el último libre del día, se muestra el estado vacío. */
const ocupadoOSinHorarios = (page, inicio) =>
  page
    .getByRole('radio', { name: `${horaDe(inicio)} (no disponible)` })
    .or(page.getByText('No quedan horarios libres ese día'));

test.describe('Reserva contra la API real', () => {
  test('envío vacío: resumen de errores enfocado, aria-invalid y enlace que lleva al campo', async ({ page }) => {
    await ir(page, '/reservar');
    await page.getByRole('radio').first().waitFor(); // horarios cargados
    await page.getByRole('button', { name: 'Reservar sesión' }).click();

    const resumen = page.locator('.resumen-errores');
    await expect(resumen).toBeFocused();
    await expect(resumen).toContainText('Nombre completo: Escribe tu nombre completo.');
    await expect(resumen).toContainText('Horario: Elige un horario libre.');
    await expect(page.getByLabel('Nombre completo')).toHaveAttribute('aria-invalid', 'true');

    await resumen.getByRole('link', { name: /Correo electrónico/ }).click();
    await expect(page.getByLabel('Correo electrónico')).toBeFocused();
    await expect(page).toHaveURL(/#\/reservar$/); // el enlace no rompió la ruta
  });

  test('reserva válida: 201, confirmación con número y el horario queda ocupado', async ({ page, request }) => {
    const { fecha, inicio } = await horarioLibre(request, 1);
    await abrirFormulario(page, 1, fecha);

    await page.getByRole('radio', { name: horaDe(inicio), exact: true }).check();
    await page.getByLabel('Nombre completo').fill('María José Andrade');
    await page.getByLabel('Correo electrónico').fill('maria.andrade@correo.com');
    await page.getByLabel('Inicial').check();
    await page.getByLabel('¿Qué quieres lograr?').fill('Entender ciclos anidados');

    const respuesta = page.waitForResponse((r) => r.url().endsWith('/api/reservas') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Reservar sesión' }).click();
    expect((await respuesta).status()).toBe(201);

    const confirmacion = page.getByRole('status').filter({ hasText: '¡Reserva registrada!' });
    await expect(confirmacion).toBeFocused();
    await expect(confirmacion).toContainText(/Tu reserva #\d+ de Lógica y algoritmos/);

    await page.getByRole('button', { name: 'Hacer otra reserva' }).click();
    await page.getByLabel('Día').fill(fecha);
    await expect(ocupadoOSinHorarios(page, inicio)).toBeVisible();
  });

  test('409: si otra persona toma el horario antes de enviar, se informa y se recargan los horarios', async ({ page, request }) => {
    const { fecha, inicio } = await horarioLibre(request, 2);
    await abrirFormulario(page, 2, fecha);
    await page.getByRole('radio', { name: horaDe(inicio), exact: true }).check();
    await page.getByLabel('Nombre completo').fill('Carlos Mendoza');
    await page.getByLabel('Correo electrónico').fill('carlos@correo.com');
    await page.getByLabel('Intermedio').check();

    await crearReserva(request, { mentoriaId: 2, inicio, nombre: 'Otra Persona' }); // gana la carrera

    await page.getByRole('button', { name: 'Reservar sesión' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'se cruza con otra reserva' })).toBeVisible();
    await expect(ocupadoOSinHorarios(page, inicio)).toBeVisible();
  });

  test('domingo: aviso inmediato sin consultar horarios', async ({ page }) => {
    await ir(page, '/reservar');
    await page.getByRole('radio').first().waitFor();
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' });
    let domingo;
    for (let d = 1; d <= 8 && !domingo; d++) {
      const f = fmt.format(new Date(Date.now() + d * 864e5));
      if (new Date(`${f}T12:00:00Z`).getUTCDay() === 0) domingo = f;
    }
    await page.getByLabel('Día').fill(domingo);
    await expect(page.getByText('Error: No hay sesiones los domingos. Elige otro día.')).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(2); // solo los de nivel
  });
});
