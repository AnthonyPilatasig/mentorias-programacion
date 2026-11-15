// Contratos de la API de la Unidad 2. Cada función devuelve datos ya validados por solicitar().
import { consulta, solicitar } from './http.js';

/** La API usa la versión de la reserva como ETag: "3". */
export const etagDe = (version) => `"${version}"`;

export const mentoriasApi = {
  listar: ({ categoria, signal } = {}) =>
    solicitar(`/api/mentorias${consulta({ categoria })}`, { signal }).then((r) => r.datos),

  obtener: (id, { signal } = {}) =>
    solicitar(`/api/mentorias/${encodeURIComponent(id)}`, { signal }).then((r) => r.datos),

  horarios: ({ fecha, mentoriaId, signal }) =>
    solicitar(`/api/horarios${consulta({ fecha, mentoriaId })}`, { signal }).then((r) => r.datos),
};

export const reservasApi = {
  /** POST público. Devuelve la reserva creada (201). */
  crear: (datos) => solicitar('/api/reservas', { method: 'POST', json: datos }).then((r) => r.datos),

  /** GET del mentor con filtros y paginación: { items, pagina, tamano, total, totalPaginas }. */
  listar: ({ estado, pagina, tamano, signal } = {}) =>
    solicitar(`/api/reservas${consulta({ estado, pagina, tamano })}`, { signal }).then((r) => r.datos),

  /** PATCH con If-Match: si otra persona cambió la reserva, la API responde 412. */
  cambiarEstado: (reserva, estado) =>
    solicitar(`/api/reservas/${reserva.id}/estado`, {
      method: 'PATCH',
      json: { estado },
      etag: etagDe(reserva.version),
    }).then((r) => r.datos),
};

export const sesionApi = {
  ingresar: (correo, password) =>
    solicitar('/api/auth/login', { method: 'POST', json: { correo, password } }).then((r) => r.datos),
  salir: () => solicitar('/api/auth/logout', { method: 'POST' }),
  actual: ({ signal } = {}) => solicitar('/api/auth/me', { signal }).then((r) => r.datos),
};
