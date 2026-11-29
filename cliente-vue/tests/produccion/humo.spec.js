import { expect, test } from '@playwright/test';

// Pruebas de humo en producción: solo lectura e inicio de sesión (no crean datos de prueba).
const API = (process.env.API_URL ?? '').replace(/\/$/, '');
const ir = (page, ruta) => page.goto(`./#${ruta}`);

// Netlify inyecta en el plan gratuito su script /.netlify/scripts/hud, que intenta ejecutar código
// inline; nuestra CSP (script-src 'self') lo bloquea a propósito. Ese es el único error tolerado:
// el pipeline comprueba aparte que nuestro index.html no tenga scripts inline.
const SCRIPT_INYECTADO_POR_NETLIFY = /^Executing inline script violates the following Content Security Policy directive 'script-src 'self''/;

/** Errores de consola (CORS, CSP, red) durante la prueba. */
function erroresDeConsola(page) {
  const errores = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !SCRIPT_INYECTADO_POR_NETLIFY.test(m.text())) errores.push(m.text());
  });
  return errores;
}

test.describe('Producción: Netlify → API en Railway → MySQL', () => {
  test('el catálogo llega desde la API pública sin errores de CORS ni CSP', async ({ page }) => {
    const errores = erroresDeConsola(page);
    const respuesta = page.waitForResponse((r) => r.url().startsWith(`${API}/api/mentorias`));
    await ir(page, '/mentorias');

    expect((await respuesta).status()).toBe(200);
    await expect(page.getByRole('article')).toHaveCount(6);
    expect(errores).toEqual([]);
  });

  test('los horarios se consultan en vivo a la base de datos', async ({ page }) => {
    const errores = erroresDeConsola(page);
    await ir(page, '/reservar?mentoria=1');
    await expect(page.locator('.horario').first()).toBeVisible();
    expect(errores).toEqual([]);
  });

  test('el mentor inicia sesión entre sitios y la sesión sobrevive a recargar la página', async ({ page }) => {
    test.skip(!process.env.MENTOR_PASSWORD, 'Sin credenciales del mentor en el entorno');
    await ir(page, '/ingresar');
    await page.getByLabel('Correo').fill(process.env.MENTOR_CORREO ?? 'mentor@mentorias.dev');
    await page.getByLabel('Contraseña').fill(process.env.MENTOR_PASSWORD);
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page).toHaveURL(/#\/panel/);
    await expect(page.getByLabel('Estado')).toBeVisible();

    // La cookie HttpOnly (SameSite=None; Secure; Partitioned) se conserva y se envía a la API.
    await page.reload();
    await expect(page).toHaveURL(/#\/panel/);
    await expect(page.getByLabel('Estado')).toBeVisible();
  });
});
