import { expect, test } from '@playwright/test';
import { crearReserva, horarioLibre, ingresarComoMentor, ir } from './utilidades.js';

test.describe('Panel del mentor', () => {
  test('sin sesión, /panel redirige al ingreso y vuelve tras iniciar sesión', async ({ page }) => {
    await ir(page, '/panel?estado=pendiente');
    await expect(page).toHaveURL(/#\/ingresar\?volver=/);
    await expect(page.getByRole('heading', { level: 1, name: 'Ingreso del mentor' })).toBeVisible();

    await page.getByLabel('Correo').fill('mentor@mentorias.dev');
    await page.getByLabel('Contraseña').fill('Mentor#2026');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page).toHaveURL(/#\/panel\?estado=pendiente$/);
    await expect(page.getByLabel('Estado')).toHaveValue('pendiente');
  });

  test('credenciales incorrectas: 401 mostrado sin revelar detalles', async ({ page }) => {
    await ir(page, '/ingresar');
    // Correo distinto al del mentor para no activar su bloqueo tras 5 fallos.
    await page.getByLabel('Correo').fill('nadie@mentorias.dev');
    await page.getByLabel('Contraseña').fill('incorrecta');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
    await expect(page.getByLabel('Contraseña')).toHaveValue('');
  });

  test('confirma una reserva con PATCH + If-Match y la tarjeta se actualiza', async ({ page, request }) => {
    const { inicio } = await horarioLibre(request, 4);
    const reserva = await crearReserva(request, { mentoriaId: 4, inicio, nombre: 'Lucía Torres' });

    await ingresarComoMentor(page);
    await page.getByLabel('Estado').selectOption('pendiente');
    const tarjeta = page.getByRole('article', { name: `#${reserva.id} · HTML, CSS y JavaScript` });
    await buscarEnPaginas(page, tarjeta);

    const patch = page.waitForRequest((r) => r.method() === 'PATCH');
    await tarjeta.getByRole('button', { name: `Confirmar la reserva ${reserva.id}` }).click();
    expect((await patch).headers()['if-match']).toBe('"1"');

    await expect(page.getByRole('status').filter({ hasText: `Reserva #${reserva.id} ahora está confirmada.` })).toBeVisible();
    await expect(tarjeta.getByText('Confirmada', { exact: true })).toBeVisible();
    await expect(tarjeta.getByText('2', { exact: true })).toBeVisible(); // versión 2
  });

  test('412: si la reserva cambió en otra pestaña, se avisa y se recarga la lista', async ({ page, request }) => {
    const { inicio } = await horarioLibre(request, 5);
    const reserva = await crearReserva(request, { mentoriaId: 5, inicio, nombre: 'Andrés Vega' });

    await ingresarComoMentor(page);
    await page.getByLabel('Estado').selectOption('pendiente');
    const tarjeta = page.getByRole('article', { name: `#${reserva.id} · SQL y modelado de datos` });
    await buscarEnPaginas(page, tarjeta);

    // "Otra pestaña" confirma la reserva con la misma sesión: la versión pasa a 2.
    const r = await page.request.patch(`/api/reservas/${reserva.id}/estado`, {
      headers: { 'If-Match': '"1"' },
      data: { estado: 'confirmada' },
    });
    expect(r.status()).toBe(200);

    await tarjeta.getByRole('button', { name: `Cancelar la reserva ${reserva.id}` }).click();
    await tarjeta.getByRole('button', { name: `Sí, cancelar la reserva ${reserva.id}` }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Se recargó la lista' })).toContainText('cambió desde que la leíste');
  });

  test('cerrar sesión invalida la sesión en el servidor', async ({ page }) => {
    await ingresarComoMentor(page);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aprende a programar');
    expect((await page.request.get('/api/auth/me')).status()).toBe(401);
    await ir(page, '/panel');
    await expect(page).toHaveURL(/#\/ingresar/);
  });
});

/** Avanza por la paginación hasta encontrar la tarjeta (la lista va ordenada por fecha). */
async function buscarEnPaginas(page, tarjeta) {
  await page.locator('.lista-reservas, .estado--vacio').first().waitFor();
  for (let i = 0; i < 30; i++) {
    if (await tarjeta.isVisible()) return;
    const siguiente = page.getByRole('button', { name: 'Siguiente' });
    if (!(await siguiente.isVisible()) || (await siguiente.isDisabled())) break;
    await siguiente.click();
    await page.locator('.lista-reservas').waitFor();
  }
  await expect(tarjeta).toBeVisible();
}
