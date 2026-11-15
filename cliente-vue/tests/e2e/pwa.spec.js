import { expect, test } from '@playwright/test';
import { ir } from './utilidades.js';

test.describe('PWA: manifest, service worker y modo sin conexión', () => {
  test('manifest instalable con íconos, scope y colores', async ({ page, request }) => {
    await ir(page, '/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();

    const respuesta = await request.get(new URL(href, page.url()).href);
    expect(respuesta.headers()['content-type']).toContain('application/manifest+json');
    const manifest = await respuesta.json();
    expect(manifest).toMatchObject({ name: 'Mentorías de código', display: 'standalone', start_url: './', scope: './', lang: 'es-EC' });
    expect(manifest.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  });

  test('sin conexión: abre la app desde caché, muestra el catálogo guardado y no finge reservar', async ({ page, context }) => {
    await ir(page, '/mentorias');
    await expect(page.getByRole('article')).toHaveCount(6);

    // Espera a que el service worker esté activo y recarga para que controle la página.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await expect(page.getByRole('article')).toHaveCount(6); // esta respuesta queda en api-catalogo

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByText('Sin conexión. Puedes revisar el catálogo guardado')).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(6);

    // Horarios y reservas nunca salen de la caché: se informa el error en lugar de datos viejos.
    await page.getByRole('link', { name: 'Reservar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Estás sin conexión');

    const caches = await page.evaluate(async () => {
      const nombres = await window.caches.keys();
      const api = await window.caches.open('api-catalogo');
      return { nombres, urls: (await api.keys()).map((r) => new URL(r.url).pathname) };
    });
    expect(caches.nombres.some((n) => n.startsWith('workbox-precache'))).toBe(true);
    expect(caches.urls.every((u) => u.startsWith('/api/mentorias'))).toBe(true); // nada personal

    await context.setOffline(false);
  });
});
