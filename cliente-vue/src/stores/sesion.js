// Único estado compartido de la app: la sesión del mentor. La necesitan la cabecera,
// la guarda del router y el panel; todo lo demás vive en el componente que lo usa.
// Los datos se exponen en solo lectura y solo estas funciones pueden modificarlos.
import { readonly, reactive } from 'vue';
import { sesionApi } from '@/services/api.js';
import { MISMO_ORIGEN } from '@/services/http.js';

const estado = reactive({ usuario: null, verificada: false });
let verificacion = null;

export const sesion = readonly(estado);

/** Pregunta a la API (una sola vez) si hay una sesión activa. */
export function verificarSesion() {
  if (estado.verificada) return Promise.resolve(estado.usuario);
  if (!MISMO_ORIGEN) {
    estado.verificada = true;
    return Promise.resolve(null);
  }
  verificacion ??= sesionApi
    .actual()
    .then((usuario) => (estado.usuario = usuario))
    .catch(() => (estado.usuario = null))
    .finally(() => {
      estado.verificada = true;
      verificacion = null;
    });
  return verificacion.then(() => estado.usuario);
}

export async function iniciarSesion(correo, password) {
  estado.usuario = await sesionApi.ingresar(correo, password);
  estado.verificada = true;
  return estado.usuario;
}

export async function cerrarSesion() {
  try {
    await sesionApi.salir();
  } finally {
    estado.usuario = null;
  }
}

/** La API respondió 401: la sesión expiró o se cerró en otro lado. */
export function sesionExpirada() {
  estado.usuario = null;
  estado.verificada = true;
}
