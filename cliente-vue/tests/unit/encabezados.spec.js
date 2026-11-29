import { describe, expect, it } from 'vitest';
import { contenidoEncabezados } from '../../scripts/encabezados-netlify.js';

describe('encabezados de Netlify (_headers)', () => {
  it('la CSP solo permite conectarse a la API del entorno', () => {
    const texto = contenidoEncabezados('https://api-ejemplo.up.railway.app/');
    expect(texto).toContain("connect-src 'self' https://api-ejemplo.up.railway.app;");
    expect(texto).toContain("script-src 'self';");
    expect(texto).toContain("frame-ancestors 'none'");
  });

  it('activa HSTS y caché inmutable para los archivos con hash', () => {
    const texto = contenidoEncabezados('');
    expect(texto).toContain('Strict-Transport-Security: max-age=31536000');
    expect(texto).toMatch(/\/assets\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
    expect(texto).toMatch(/\/sw\.js\n {2}Cache-Control: no-cache/);
    expect(texto).toContain("connect-src 'self';");
  });
});
