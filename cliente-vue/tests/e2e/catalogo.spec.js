import { expect, test } from '@playwright/test';
import { ir } from './utilidades.js';

test.describe('Catálogo y navegación', () => {
  test('lista las 6 mentorías de la API y filtra por categoría con la URL sincronizada', async ({ page }) => {
    await ir(page, '/mentorias');
    await expect(page.getByRole('heading', { level: 1, name: 'Temas de mentoría' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(6);
    await expect(page.getByText('Mostrando 6 mentorías.')).toBeVisible();

    await page.getByRole('button', { name: 'Java y POO' }).click();
    await expect(page.getByRole('button', { name: 'Java y POO' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('article')).toHaveCount(3);
    await expect(page).toHaveURL(/#\/mentorias\?categoria=java$/);

    // Atrás/Adelante no aplica con router.replace: el filtro reemplaza la entrada, se comparte por URL.
    await page.reload();
    await expect(page.getByRole('article')).toHaveCount(3);
  });

  test('abre el detalle y lleva al formulario con la mentoría preseleccionada', async ({ page }) => {
    await ir(page, '/mentorias');
    await page.getByRole('link', { name: 'Programación orientada a objetos' }).click();
    await expect(page).toHaveURL(/#\/mentorias\/3$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Programación orientada a objetos' })).toBeFocused();
    await expect(page.getByText('90 minutos')).toBeVisible();

    await page.getByRole('link', { name: 'Reservar esta mentoría' }).click();
    await expect(page.getByLabel('Mentoría')).toHaveValue('3');
  });

  test('una mentoría inexistente muestra el error 404 de la API', async ({ page }) => {
    await ir(page, '/mentorias/999');
    await expect(page.getByRole('alert')).toContainText('No se pudo completar la petición');
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  });

  test('ruta desconocida muestra la vista 404 de la app', async ({ page }) => {
    await ir(page, '/no-existe');
    await expect(page.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeVisible();
    await expect(page).toHaveTitle('Página no encontrada · Mentorías de código');
  });

  test('menú adaptable en móvil: aria-expanded y cierre con Esc devolviendo el foco', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await ir(page, '/');
    const menu = page.getByRole('button', { name: 'Menú' });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeHidden();

    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('link', { name: 'Mentorías', exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeFocused();
  });

  test('enlace "Saltar al contenido" es el primer elemento enfocable', async ({ page }) => {
    await ir(page, '/');
    await page.keyboard.press('Tab');
    const salto = page.getByRole('link', { name: 'Saltar al contenido' });
    await expect(salto).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#contenido')).toBeFocused();
  });
});
