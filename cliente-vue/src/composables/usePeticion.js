import { computed, getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue';
import { esCancelacion } from '@/services/http.js';

/** Vacío por defecto: lista sin elementos, página sin items o sin datos. */
const esVacioPorDefecto = (datos) =>
  datos == null || (Array.isArray(datos) && datos.length === 0) || (Array.isArray(datos?.items) && datos.items.length === 0);

/**
 * Ejecuta una petición y expone su estado: 'inactivo' | 'cargando' | 'exito' | 'vacio' | 'error'.
 *
 * Control de concurrencia: cada ejecución aborta la anterior (AbortController) y además lleva
 * un número de turno; si una respuesta vieja llega tarde, se descarta. Así, al cambiar rápido de
 * filtro o de fecha, la pantalla siempre muestra el resultado de la última petición.
 *
 * @param {(signal: AbortSignal, ...args: any[]) => Promise<any>} funcion
 */
export function usePeticion(funcion, { esVacio = esVacioPorDefecto } = {}) {
  const estado = ref('inactivo');
  const datos = shallowRef(null);
  const error = shallowRef(null);
  let controlador = null;
  let turno = 0;

  async function ejecutar(...args) {
    controlador?.abort();
    const actual = new AbortController();
    controlador = actual;
    const miTurno = ++turno;
    estado.value = 'cargando';
    error.value = null;

    try {
      const resultado = await funcion(actual.signal, ...args);
      if (miTurno !== turno) return undefined; // llegó tarde: hay una petición más nueva
      datos.value = resultado;
      estado.value = esVacio(resultado) ? 'vacio' : 'exito';
      return resultado;
    } catch (e) {
      if (miTurno !== turno || esCancelacion(e)) return undefined;
      error.value = e;
      estado.value = 'error';
      return undefined;
    } finally {
      if (controlador === actual) controlador = null;
    }
  }

  /** Cancela la petición en curso; las respuestas pendientes se ignoran. */
  function cancelar() {
    controlador?.abort();
    controlador = null;
    turno++;
  }

  /** Reemplaza los datos sin pedirlos de nuevo (p. ej. tras actualizar un elemento). */
  function establecer(nuevos) {
    datos.value = nuevos;
    estado.value = esVacio(nuevos) ? 'vacio' : 'exito';
  }

  // Si el componente se desmonta, la petición en curso se aborta.
  if (getCurrentScope()) onScopeDispose(cancelar);

  return { estado, datos, error, ejecutar, cancelar, establecer, cargando: computed(() => estado.value === 'cargando') };
}
