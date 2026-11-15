import { describe, expect, it } from 'vitest';
import { effectScope } from 'vue';
import { usePeticion } from '@/composables/usePeticion.js';
import { ErrorApi } from '@/services/http.js';

/** Promesa controlable desde la prueba que además respeta el AbortSignal. */
function diferida(signal) {
  let resolver;
  const promesa = new Promise((res, rej) => {
    resolver = res;
    signal?.addEventListener('abort', () => rej(new DOMException('abortada', 'AbortError')));
  });
  return { promesa, resolver };
}

describe('usePeticion', () => {
  it('pasa por cargando → exito', async () => {
    const p = usePeticion(async () => [{ id: 1 }]);
    const promesa = p.ejecutar();
    expect(p.estado.value).toBe('cargando');
    await promesa;
    expect(p.estado.value).toBe('exito');
    expect(p.datos.value).toEqual([{ id: 1 }]);
  });

  it('distingue vacío de éxito (lista o página sin items)', async () => {
    const lista = usePeticion(async () => []);
    await lista.ejecutar();
    expect(lista.estado.value).toBe('vacio');

    const pagina = usePeticion(async () => ({ items: [], total: 0 }));
    await pagina.ejecutar();
    expect(pagina.estado.value).toBe('vacio');
  });

  it('guarda el error y pasa a estado error', async () => {
    const p = usePeticion(async () => {
      throw new ErrorApi(500, { detail: 'falló' });
    });
    await p.ejecutar();
    expect(p.estado.value).toBe('error');
    expect(p.error.value.message).toBe('falló');
  });

  it('condición de carrera: aborta la petición anterior y descarta su respuesta tardía', async () => {
    const llamadas = [];
    const p = usePeticion((signal, valor) => {
      const d = diferida(signal);
      llamadas.push({ signal, d, valor });
      return d.promesa;
    });

    const primera = p.ejecutar('java');
    const segunda = p.ejecutar('web');
    expect(llamadas[0].signal.aborted).toBe(true);
    expect(llamadas[1].signal.aborted).toBe(false);

    llamadas[1].d.resolver(['web']);
    await segunda;
    llamadas[0].d.resolver(['java']); // llega tarde: no debe pisar el resultado
    await primera;

    expect(p.datos.value).toEqual(['web']);
    expect(p.estado.value).toBe('exito');
  });

  it('descarta respuestas viejas aunque la función ignore el AbortSignal', async () => {
    const resolvedores = [];
    const p = usePeticion((_signal, valor) => new Promise((r) => resolvedores.push(() => r(valor))));
    const a = p.ejecutar('vieja');
    const b = p.ejecutar('nueva');
    resolvedores[1]();
    resolvedores[0]();
    await Promise.all([a, b]);
    expect(p.datos.value).toBe('nueva');
  });

  it('al destruir el ámbito (desmontar el componente) aborta la petición en curso', () => {
    let senal;
    const scope = effectScope();
    scope.run(() => {
      const p = usePeticion((signal) => {
        senal = signal;
        return new Promise(() => {});
      });
      p.ejecutar();
    });
    scope.stop();
    expect(senal.aborted).toBe(true);
  });

  it('establecer() reemplaza los datos sin pedirlos de nuevo', () => {
    const p = usePeticion(async () => null);
    p.establecer({ items: [{ id: 1 }] });
    expect(p.estado.value).toBe('exito');
  });
});
