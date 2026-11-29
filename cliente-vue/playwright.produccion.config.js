import { defineConfig, devices } from '@playwright/test';

// Unidad 4: pruebas de humo contra producción, después de cada despliegue.
//   FRONT_URL=https://<sitio>.netlify.app/ API_URL=https://<api>.up.railway.app npx playwright test -c playwright.produccion.config.js
export default defineConfig({
  testDir: 'tests/produccion',
  timeout: 45_000,
  expect: { timeout: 15_000 }, // la primera petición puede tardar más (arranque en frío)
  workers: 1,
  retries: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-produccion' }]],
  use: {
    baseURL: process.env.FRONT_URL,
    locale: 'es-EC',
    timezoneId: 'America/Guayaquil',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
