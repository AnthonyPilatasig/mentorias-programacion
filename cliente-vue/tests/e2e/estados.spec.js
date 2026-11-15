import { expect, test } from '@playwright/test';
import { ir } from './utilidades.js';

// Estas pruebas manipulan la red con page.route; el service worker se bloquea para que
// todas las peticiones pasen por el interceptor de Playwright.
test.use({ serviceWorkers: 'block' });

const json = (cuerpo, status = 200) => ({
  status,
  contentType: status >= 400 ? 'application/problem+json' : 'application/json',
  body: JSON.stringify(cuerpo),
});

/** Horarios fijos para que las pruebas de envío no dependan de la agenda real. */
const horariosFijos = (page) =>
  page.route('**/api/horarios?**', (route) =>
    route.fulfill(
      json({
        horarios: [
          { inicio: '2030-01-07T10:00:00-05:00', fin: '2030-01-07T11:00:00-05:00', disponible: true },
          { inicio: '2030-01-07T10:30:00-05:00', fin: '2030-01-07T11:30:00-05:00', disponible: false },
        ],
      }),
    ),
  );

test.describe('Estados de carga, vacío, error y concurrencia', () => {
  test('carga → error de red → reintentar → éxito', async ({ page }) => {
    let fallar = true;
    await page.route('**/api/mentorias', async (route) => {
      await new Promise((r) => setTimeout(r, 400));
      if (fallar) return route.abort('connectionrefused');
      return route.continue();
    });

    await ir(page, '/mentorias');
    await expect(page.getByRole('status').filter({ hasText: 'Cargando mentorías…' })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('No se pudo conectar con la API');

    fallar = false;
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByRole('article')).toHaveCount(6);
  });

  test('estado vacío cuando la API devuelve una lista sin elementos', async ({ page }) => {
    await page.route('**/api/mentorias?categoria=datos', (route) => route.fulfill(json([])));
    await ir(page, '/mentorias?categoria=datos');
    await expect(page.getByText('No hay mentorías en esta área por ahora.')).toBeVisible();
  });

  test('error 500 con ProblemDetails: se muestra el detalle y el traceId', async ({ page }) => {
    await page.route('**/api/mentorias', (route) =>
      route.fulfill(json({ status: 500, title: 'Error interno', detail: 'Ocurrió un error inesperado.', traceId: '00-abc-01' }, 500)),
    );
    await ir(page, '/mentorias');
    await expect(page.getByRole('alert')).toContainText('Ocurrió un error inesperado.');
    await expect(page.getByRole('alert')).toContainText('00-abc-01');
  });

  test('respuesta 200 que no es JSON se trata como error (no se confía solo en el status)', async ({ page }) => {
    await page.route('**/api/mentorias', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<html>proxy</html>' }),
    );
    await ir(page, '/mentorias');
    await expect(page.getByRole('alert')).toContainText('formato inesperado');
  });

  test('condición de carrera: una respuesta lenta y vieja no pisa a la más reciente', async ({ page }) => {
    const abortadas = [];
    page.on('requestfailed', (r) => abortadas.push(r.url()));

    // "java" tarda 1,5 s; "web" responde al instante.
    await page.route('**/api/mentorias?categoria=java', async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.continue().catch(() => {});
    });

    await ir(page, '/mentorias');
    await expect(page.getByRole('article')).toHaveCount(6);
    await page.getByRole('button', { name: 'Java y POO' }).click();
    await page.getByRole('button', { name: 'Web' }).click();

    await expect(page.getByRole('article')).toHaveCount(1);
    await page.waitForTimeout(1800); // deja que la respuesta vieja "llegue"
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'HTML, CSS y JavaScript' })).toBeVisible();
    expect(abortadas.some((u) => u.includes('categoria=java'))).toBe(true); // AbortController
  });

  test('429 al reservar: se muestra el mensaje de la API y el botón vuelve a habilitarse', async ({ page }) => {
    await page.route('**/api/reservas', (route) =>
      route.fulfill(json({ status: 429, codigo: 'demasiadas_peticiones', detail: 'Hiciste demasiadas peticiones seguidas. Espera un momento y vuelve a intentarlo.' }, 429)),
    );
    await horariosFijos(page);
    await ir(page, '/reservar');
    await page.locator('.horario:not(.horario--ocupado) input').first().check();
    await page.getByLabel('Nombre completo').fill('Ana Ruiz');
    await page.getByLabel('Correo electrónico').fill('ana@correo.com');
    await page.getByLabel('Inicial').check();
    await page.getByRole('button', { name: 'Reservar sesión' }).click();
    await expect(page.getByRole('alert')).toContainText('demasiadas peticiones');
    await expect(page.getByRole('button', { name: 'Reservar sesión' })).toBeEnabled();
  });

  test('400 de la API: los errores por campo se muestran junto a cada control', async ({ page }) => {
    await page.route('**/api/reservas', (route) =>
      route.fulfill(json({ status: 400, codigo: 'validacion', errors: { correo: ['Escribe un correo válido, por ejemplo nombre@dominio.com.'] } }, 400)),
    );
    await horariosFijos(page);
    await ir(page, '/reservar');
    await page.locator('.horario:not(.horario--ocupado) input').first().check();
    await page.getByLabel('Nombre completo').fill('Ana Ruiz');
    await page.getByLabel('Correo electrónico').fill('ana@correo.com');
    await page.getByLabel('Inicial').check();
    await page.getByRole('button', { name: 'Reservar sesión' }).click();
    await expect(page.locator('#campo-correo-error')).toHaveText('Error: Escribe un correo válido, por ejemplo nombre@dominio.com.');
    await expect(page.locator('.resumen-errores')).toBeFocused();
  });
});
