// Genera las figuras del informe: diagrama de componentes y salidas de Vitest y Playwright como imagen.
// Uso: npm test -- --reporter=verbose > evidencias/vitest.txt ; npx playwright test --reporter=list > evidencias/playwright.txt
//      node scripts/figuras.mjs
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = (ruta) => fileURLToPath(new URL(`../${ruta}`, import.meta.url));
const navegador = await chromium.launch();
const page = await navegador.newPage({ deviceScaleFactor: 2, viewport: { width: 1540, height: 800 } });

// 1) Diagrama de componentes
await page.goto(pathToFileURL(raiz('docs/diagrama-componentes.html')).href);
await page.locator('#lienzo').screenshot({ path: raiz('evidencias/diagrama-componentes.png') });
console.log('✓ diagrama-componentes.png');

// 2) Salidas de pruebas con aspecto de terminal (como en los anexos de la Unidad 2)
const escapar = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

async function terminal(archivo, salida, comando, limpiar) {
  const lineas = limpiar((await readFile(raiz(archivo), 'utf8')).replace(/\r/g, '').split('\n'));
  const mitad = Math.ceil(lineas.length / 2);
  const col = (ls) => `<pre>${ls.map((l) => escapar(l).replace(/^(\s*)(✓|ok)/, '$1<i>$2</i>')).join('\n')}</pre>`;
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#0e1a2b}
    #t{padding:14px 18px;width:1500px;color:#d6deea;font:11.5px/1.5 Consolas,monospace}
    h1{font:600 12px Consolas,monospace;color:#7ee0c3;margin:0 0 8px}
    .cols{display:grid;grid-template-columns:1fr 1fr;gap:18px} pre{margin:0;white-space:pre-wrap}
    i{font-style:normal;color:#7ee0c3}</style>
    <div id="t"><h1>$ ${escapar(comando)}</h1><div class="cols">${col(lineas.slice(0, mitad))}${col(lineas.slice(mitad))}</div></div>`);
  await page.locator('#t').screenshot({ path: raiz(`evidencias/${salida}`) });
  console.log('✓', salida);
}

const recortar = (texto) => texto.replace(/^\s*(✓|ok\s+\d+)\s+(\[chromium\] › )?(tests[\\/](unit|e2e)[\\/])?/, (_m, marca) => ` ${marca.startsWith('ok') ? '✓' : marca} `);

await terminal('evidencias/vitest.txt', 'terminal-vitest.png', 'npm test -- --reporter=verbose   (Vitest + Vue Test Utils)', (ls) =>
  ls.filter((l) => /✓|Test Files|Tests\s/.test(l)).map((l) => recortar(l).replace(/\s+\d+ms$/, '')),
);
await terminal('evidencias/playwright.txt', 'terminal-playwright.png', 'npx playwright test   (contra la API real en Docker)', (ls) =>
  ls.filter((l) => /^\s*ok\s+\d+|passed|failed/.test(l)).map((l) => recortar(l).replace(/\.spec\.js:\d+:\d+ › /, ' › ')),
);

await navegador.close();
