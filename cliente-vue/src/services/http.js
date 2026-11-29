// Único punto de acceso HTTP de la aplicación. Ningún componente llama a fetch directamente.
// Responsabilidades: URL base, encabezados, tiempo máximo, cancelación, validar response.ok
// y convertir cualquier fallo en un ErrorApi con el formato ProblemDetails (RFC 9457) de la API.

/** Vacío = mismo origen (la API sirve la app en /app/). En Netlify y GitHub Pages: URL pública de la API (VITE_API_URL). */
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const MISMO_ORIGEN = API_URL === '';
export const TIEMPO_MAXIMO_MS = 10_000;

const MENSAJES_POR_ESTADO = {
  400: 'Revisa los datos enviados.',
  401: 'Tu sesión no es válida o expiró. Vuelve a ingresar.',
  403: 'No tienes permiso para esta acción.',
  404: 'No encontramos lo que buscas.',
  409: 'La operación entra en conflicto con el estado actual.',
  412: 'Los datos cambiaron mientras los veías. Vuelve a cargarlos.',
  429: 'Hiciste demasiadas peticiones seguidas. Espera un momento.',
  500: 'El servidor tuvo un problema. Inténtalo más tarde.',
  503: 'El servicio no está disponible en este momento.',
};

/** Error de la API con el cuerpo ProblemDetails: title, detail, codigo, errors por campo, traceId. */
export class ErrorApi extends Error {
  constructor(status, problema = {}) {
    super(problema.detail || problema.title || MENSAJES_POR_ESTADO[status] || `Error ${status}`);
    this.name = 'ErrorApi';
    this.status = status;
    this.codigo = problema.codigo ?? null;
    this.campos = problema.errors ?? {};
    this.traceId = problema.traceId ?? null;
  }

  /** status 0: no hubo respuesta HTTP (sin red, API apagada, CORS o tiempo agotado). */
  get esDeRed() {
    return this.status === 0;
  }
}

/** true si la petición se canceló a propósito (respuesta obsoleta o componente desmontado). */
export const esCancelacion = (error) => error?.name === 'AbortError';

export async function solicitar(ruta, { method = 'GET', json, etag, signal, timeout = TIEMPO_MAXIMO_MS } = {}) {
  const headers = { Accept: 'application/json, application/problem+json' };
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  if (etag) headers['If-Match'] = etag;

  const limite = AbortSignal.timeout(timeout);
  const senal = signal ? AbortSignal.any([signal, limite]) : limite;

  let respuesta;
  try {
    respuesta = await fetch(API_URL + ruta, {
      method,
      headers,
      body: json === undefined ? undefined : JSON.stringify(json),
      // Entre sitios (Netlify -> Railway) la cookie de sesión HttpOnly viaja con credentials: 'include';
      // la API solo lo permite a los orígenes configurados en CORS.
      credentials: MISMO_ORIGEN ? 'same-origin' : 'include',
      signal: senal,
    });
  } catch (error) {
    if (signal?.aborted) throw error; // cancelación pedida por quien llama
    if (limite.aborted) {
      throw new ErrorApi(0, { codigo: 'tiempo_agotado', detail: 'El servidor tardó demasiado en responder. Inténtalo de nuevo.' });
    }
    throw new ErrorApi(0, {
      codigo: 'sin_conexion',
      detail: navigator.onLine
        ? 'No se pudo conectar con la API. Inténtalo de nuevo en unos segundos.'
        : 'Estás sin conexión. Esta acción necesita internet.',
    });
  }

  const datos = await leerCuerpo(respuesta);
  if (!respuesta.ok) throw new ErrorApi(respuesta.status, datos ?? {});
  if (datos === undefined) {
    throw new ErrorApi(respuesta.status, { codigo: 'respuesta_invalida', detail: 'La API respondió con un formato inesperado.' });
  }
  return { datos, etag: respuesta.headers.get('ETag') };
}

/** null si no hay cuerpo (204), el JSON si lo hay, undefined si el cuerpo no es JSON válido. */
async function leerCuerpo(respuesta) {
  if (respuesta.status === 204) return null;
  const tipo = respuesta.headers.get('Content-Type') ?? '';
  if (!tipo.includes('json')) return respuesta.ok ? undefined : null;
  try {
    return await respuesta.json();
  } catch (error) {
    if (esCancelacion(error)) throw error;
    return respuesta.ok ? undefined : null;
  }
}

/** Arma ?a=1&b=2 omitiendo valores vacíos. */
export function consulta(parametros) {
  const qs = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== null && valor !== '') qs.set(clave, String(valor));
  }
  const texto = qs.toString();
  return texto ? `?${texto}` : '';
}
