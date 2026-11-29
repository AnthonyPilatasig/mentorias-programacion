// Unidad 4: encabezados HTTP del front-end publicado en Netlify (archivo dist/_headers).
// Se generan en el build porque la CSP debe permitir conectarse solo a la API de ese entorno (VITE_API_URL).

/** Texto del archivo _headers de Netlify para la URL de API indicada (vacía = mismo origen). */
export function contenidoEncabezados(apiUrl = '') {
  const api = apiUrl ? new URL(apiUrl).origin : '';
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'", // atributos style del HTML estático que genera Vue
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${api ? ` ${api}` : ''}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');

  return `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/index.html
  Cache-Control: no-cache

/sw.js
  Cache-Control: no-cache
`;
}

/** Plugin de Vite: escribe dist/_headers solo en el build. */
export function encabezadosNetlify(apiUrl) {
  return {
    name: 'encabezados-netlify',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '_headers', source: contenidoEncabezados(apiUrl) });
    },
  };
}
