import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ingresarComoMentor, ir } from './utilidades.js';

const ANCHOS = [360, 768, 1280];
const ETIQUETAS_WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function auditar(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(ETIQUETAS_WCAG).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  // Sin desbordamiento horizontal (también equivale a zoom 400 % a 360 px).
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
}

for (const ancho of ANCHOS) {
  test.describe(`axe-core y desbordamiento a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 900 } });

    test('inicio, catálogo y detalle', async ({ page }) => {
      await ir(page, '/');
      await auditar(page);
      await ir(page, '/mentorias');
      await expect(page.getByRole('article')).toHaveCount(6);
      await auditar(page);
      await ir(page, '/mentorias/3');
      await expect(page.getByRole('heading', { level: 1, name: 'Programación orientada a objetos' })).toBeVisible();
      await auditar(page);
    });

    test('formulario con errores visibles', async ({ page }) => {
      await ir(page, '/reservar');
      await page.getByRole('radio').first().waitFor();
      await page.getByRole('button', { name: 'Reservar sesión' }).click();
      await expect(page.locator('.resumen-errores')).toBeVisible();
      await auditar(page);
    });

    test('ingreso y panel del mentor', async ({ page }) => {
      await ir(page, '/ingresar');
      await auditar(page);
      await ingresarComoMentor(page);
      await page.locator('.lista-reservas, .estado--vacio').first().waitFor();
      await auditar(page);
    });
  });
}
