// Capturas de evidencia contra la app servida por Docker (http://localhost:8080/app/).
// Uso: docker compose up -d && node scripts/capturas.mjs
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE_URL ?? 'http://localhost:8080/app/';
const salida = fileURLToPath(new URL('../evidencias/', import.meta.url));
await mkdir(salida, { recursive: true });

const navegador = await chromium.launch();

async function contexto(ancho, alto = 900) {
  const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, locale: 'es-EC', timezoneId: 'America/Guayaquil', deviceScaleFactor: 1.5 });
  // El aviso "lista para usarse sin conexión" se oculta en las capturas para no tapar contenido.
  await ctx.addInitScript(() => {
    const estilo = document.createElement('style');
    estilo.textContent = '.pwa-region { display: none !important; }';
    document.addEventListener('DOMContentLoaded', () => document.head.append(estilo));
  });
  return ctx;
}
const ir = (page, ruta) => page.goto(`${BASE}#${ruta}`);

// Día con buena disponibilidad (las pruebas E2E van ocupando los primeros días).
async function diaConHorarios(mentoriaId, minimoLibres = 8) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' });
  for (let d = 1; d <= 45; d++) {
    const fecha = fmt.format(new Date(Date.now() + d * 864e5));
    if (new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0) continue;
    const r = await fetch(new URL(`/api/horarios?fecha=${fecha}&mentoriaId=${mentoriaId}`, BASE));
    if ((await r.json()).horarios.filter((h) => h.disponible).length >= minimoLibres) return fecha;
  }
  throw new Error('No hay días con suficientes horarios libres');
}
const fechaCapturas = await diaConHorarios(3);
async function abrirReserva(page, ruta) {
  await ir(page, ruta);
  await page.getByLabel('Día').fill(fechaCapturas);
  await page.locator('.horario').first().waitFor();
}
const foto = (page, nombre, completa = false) => page.screenshot({ path: `${salida}${nombre}.png`, fullPage: completa });

// 1) Catálogo en tres anchos
for (const ancho of [1280, 768, 360]) {
  const ctx = await contexto(ancho);
  const page = await ctx.newPage();
  await ir(page, '/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await foto(page, `inicio-${ancho}`);
  await ir(page, '/mentorias');
  await page.getByRole('article').first().waitFor();
  await foto(page, `catalogo-${ancho}`, ancho !== 360);
  await ctx.close();
}

// 2) Formulario: errores, horarios y confirmación (360 y 1280)
{
  const ctx = await contexto(1280, 1300);
  const page = await ctx.newPage();
  await abrirReserva(page, '/reservar?mentoria=3');
  await foto(page, 'reservar-horarios-1280', true);
  await page.locator('.horario:not(.horario--ocupado) input').nth(2).check();
  await page.getByLabel('Nombre completo').fill('Sofía Paredes');
  await page.getByLabel('Correo electrónico').fill('sofia.paredes@correo.com');
  await page.getByLabel('Intermedio').check();
  await page.getByLabel('¿Qué quieres lograr?').fill('Practicar polimorfismo con ejercicios');
  await page.getByRole('button', { name: 'Reservar sesión' }).click();
  await page.getByText('¡Reserva registrada!').waitFor();
  await page.setViewportSize({ width: 1280, height: 420 });
  await foto(page, 'reservar-confirmacion-1280');
  await ctx.close();
}
{
  const ctx = await contexto(360, 1000);
  const page = await ctx.newPage();
  await abrirReserva(page, '/reservar');
  await page.getByLabel('Nombre completo').fill('J');
  await page.getByLabel('Correo electrónico').fill('malo');
  await page.getByRole('button', { name: 'Reservar sesión' }).click();
  await page.locator('.resumen-errores').waitFor();
  await foto(page, 'reservar-errores-360');
  await page.getByRole('button', { name: 'Menú' }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await foto(page, 'menu-abierto-360');
  await ctx.close();
}

// 3) Panel del mentor
{
  const ctx = await contexto(1280, 1100);
  const page = await ctx.newPage();
  await ir(page, '/ingresar');
  await page.getByLabel('Correo').fill('mentor@mentorias.dev');
  await page.getByLabel('Contraseña').fill('Mentor#2026');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.locator('.lista-reservas').waitFor();
  // Se confirma la reserva recién creada en el paso 2 (no se tocan datos de demostración anteriores).
  const nueva = await page.request.get(`${new URL('/api/reservas', BASE)}?estado=pendiente&tamano=100`);
  const ultima = (await nueva.json()).items.filter((r) => r.nombre === 'Sofía Paredes').at(-1);
  await page.getByLabel('Estado').selectOption('pendiente');
  await page.locator('.lista-reservas').waitFor();
  const tarjeta = page.getByRole('article', { name: new RegExp(`^#${ultima.id} ·`) });
  while (!(await tarjeta.isVisible())) {
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.locator('.lista-reservas').waitFor();
  }
  await tarjeta.getByRole('button', { name: /^Confirmar/ }).click();
  await page.locator('.aviso--exito').waitFor();
  await foto(page, 'panel-1280', true);
  await ctx.close();
}

// 4) Sin conexión (service worker + caché del catálogo)
{
  const ctx = await contexto(360, 800);
  const page = await ctx.newPage();
  await ir(page, '/mentorias');
  await page.getByRole('article').first().waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole('article').first().waitFor();
  await ctx.setOffline(true);
  await page.reload();
  await page.getByText('Sin conexión.').waitFor();
  await page.getByRole('article').first().waitFor();
  await foto(page, 'offline-catalogo-360');
  await ir(page, '/reservar');
  await page.getByRole('alert').waitFor();
  await foto(page, 'offline-reservar-360');
  await ctx.close();
}

await navegador.close();
console.log('Capturas guardadas en', salida);
