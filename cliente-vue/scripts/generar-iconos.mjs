// Genera los íconos PNG de la PWA a partir de un diseño HTML/SVG con Chromium (Playwright).
// Uso: node scripts/generar-iconos.mjs
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const salida = fileURLToPath(new URL('../public/', import.meta.url));

// "maskable": el logo ocupa el 60 % central para sobrevivir a recortes circulares.
const icono = (tam, { maskable = false, radio = 0.22 } = {}) => `
  <html><body style="margin:0">
    <div style="width:${tam}px;height:${tam}px;display:grid;place-items:center;background:#0a6f6a;
      border-radius:${maskable ? 0 : tam * radio}px;font:700 ${tam * (maskable ? 0.27 : 0.38)}px Consolas,Menlo,monospace;color:#fff">
      &lt;/&gt;
    </div>
  </body></html>`;

const iconos = [
  ['pwa-192.png', 192, {}],
  ['pwa-512.png', 512, {}],
  ['pwa-maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, { maskable: true }],
];

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
for (const [nombre, tam, opciones] of iconos) {
  await pagina.setViewportSize({ width: tam, height: tam });
  await pagina.setContent(icono(tam, opciones));
  await pagina.screenshot({ path: salida + nombre, omitBackground: true });
  console.log('✓', nombre);
}
await navegador.close();
