import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi, consulta, esCancelacion, solicitar } from '@/services/http.js';
import { etagDe, reservasApi } from '@/services/api.js';

const respuestaJson = (cuerpo, { status = 200, tipo = 'application/json', headers = {} } = {}) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': tipo, ...headers } });

const simularFetch = (implementacion) => vi.spyOn(globalThis, 'fetch').mockImplementation(implementacion);

afterEach(() => vi.useRealTimers());

describe('solicitar()', () => {
  it('devuelve los datos y el ETag cuando response.ok es true', async () => {
    simularFetch(async () => respuestaJson({ id: 7 }, { status: 201, headers: { ETag: '"1"' } }));
    await expect(solicitar('/api/reservas', { method: 'POST', json: {} })).resolves.toEqual({ datos: { id: 7 }, etag: '"1"' });
  });

  it('envía JSON, Accept e If-Match y usa credenciales del mismo origen', async () => {
    const fetchMock = simularFetch(async () => respuestaJson({}));
    await solicitar('/api/x', { method: 'PATCH', json: { estado: 'confirmada' }, etag: '"3"' });
    const [url, opciones] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/x');
    expect(opciones.headers).toMatchObject({ 'Content-Type': 'application/json', 'If-Match': '"3"' });
    expect(opciones.headers.Accept).toContain('application/problem+json');
    expect(opciones.body).toBe('{"estado":"confirmada"}');
    expect(opciones.credentials).toBe('same-origin');
  });

  it('convierte un ProblemDetails (RFC 9457) en ErrorApi con status, codigo, campos y traceId', async () => {
    simularFetch(async () =>
      respuestaJson(
        { status: 400, title: 'Petición inválida', detail: 'Datos inválidos', codigo: 'validacion', errors: { correo: ['Correo inválido'] }, traceId: 't-1' },
        { status: 400, tipo: 'application/problem+json' },
      ),
    );
    const error = await solicitar('/api/reservas').catch((e) => e);
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({ status: 400, codigo: 'validacion', campos: { correo: ['Correo inválido'] }, traceId: 't-1', message: 'Datos inválidos' });
  });

  it('usa un mensaje por defecto si el error no trae cuerpo', async () => {
    simularFetch(async () => new Response(null, { status: 503 }));
    const error = await solicitar('/api/x').catch((e) => e);
    expect(error.status).toBe(503);
    expect(error.message).toBe('El servicio no está disponible en este momento.');
  });

  it('rechaza un 200 cuyo cuerpo no es JSON (no basta con response.ok)', async () => {
    simularFetch(async () => new Response('<html></html>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
    const error = await solicitar('/api/x').catch((e) => e);
    expect(error.codigo).toBe('respuesta_invalida');
  });

  it('acepta 204 sin cuerpo', async () => {
    simularFetch(async () => new Response(null, { status: 204 }));
    await expect(solicitar('/api/auth/logout', { method: 'POST' })).resolves.toEqual({ datos: null, etag: null });
  });

  it('un fallo de red se convierte en ErrorApi con status 0', async () => {
    simularFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    const error = await solicitar('/api/x').catch((e) => e);
    expect(error.esDeRed).toBe(true);
    expect(error.codigo).toBe('sin_conexion');
  });

  it('la cancelación pedida por quien llama se propaga como AbortError', async () => {
    simularFetch((_url, { signal }) => new Promise((_, rechazar) => signal.addEventListener('abort', () => rechazar(signal.reason))));
    const controlador = new AbortController();
    const promesa = solicitar('/api/x', { signal: controlador.signal });
    controlador.abort();
    const error = await promesa.catch((e) => e);
    expect(esCancelacion(error)).toBe(true);
  });

  it('agota el tiempo máximo y lo informa como error de red', async () => {
    simularFetch((_url, { signal }) => new Promise((_, rechazar) => signal.addEventListener('abort', () => rechazar(signal.reason))));
    const error = await solicitar('/api/x', { timeout: 20 }).catch((e) => e);
    expect(error.codigo).toBe('tiempo_agotado');
  });
});

describe('contratos de la API', () => {
  it('consulta() omite parámetros vacíos', () => {
    expect(consulta({ estado: '', pagina: 2, tamano: undefined, correo: null })).toBe('?pagina=2');
    expect(consulta({})).toBe('');
  });

  it('cambiarEstado envía la versión como If-Match entre comillas', async () => {
    const fetchMock = simularFetch(async () => respuestaJson({ id: 4, version: 3 }));
    await reservasApi.cambiarEstado({ id: 4, version: 2 }, 'confirmada');
    expect(etagDe(2)).toBe('"2"');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/reservas/4/estado');
    expect(fetchMock.mock.calls[0][1].headers['If-Match']).toBe('"2"');
  });
});
