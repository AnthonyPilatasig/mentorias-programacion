// Validación del formulario de reserva en el cliente. Replica las reglas de la API
// (Validadores.cs) para avisar antes de enviar; la API sigue siendo la autoridad.
import { esDomingo } from './fechas.js';

export const LIMITES = { nombreMin: 3, nombreMax: 80, correoMax: 120, mensajeMax: 500 };

const NOMBRE = /^\p{L}[\p{L} '.-]*$/u;
const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

export const normalizar = (texto) => (texto ?? '').trim().replace(/\s+/g, ' ');

export function validarNombre(valor) {
  const nombre = normalizar(valor);
  if (!nombre) return 'Escribe tu nombre completo.';
  if (nombre.length < LIMITES.nombreMin || nombre.length > LIMITES.nombreMax) {
    return `El nombre debe tener entre ${LIMITES.nombreMin} y ${LIMITES.nombreMax} caracteres.`;
  }
  if (!NOMBRE.test(nombre)) return 'El nombre solo puede contener letras, espacios, apóstrofos, puntos y guiones.';
  return null;
}

export function validarCorreo(valor) {
  const correo = normalizar(valor).toLowerCase();
  if (!correo) return 'Escribe tu correo electrónico.';
  if (correo.length > LIMITES.correoMax) return `El correo admite como máximo ${LIMITES.correoMax} caracteres.`;
  if (!CORREO.test(correo)) return 'Escribe un correo válido, por ejemplo nombre@dominio.com.';
  return null;
}

/** Devuelve { campo: mensaje } solo con los campos que tienen error. */
export function validarReserva(datos) {
  const errores = {
    mentoriaId: datos.mentoriaId ? null : 'Selecciona una mentoría.',
    fecha: !datos.fecha ? 'Elige un día.' : esDomingo(datos.fecha) ? 'No hay sesiones los domingos.' : null,
    inicio: datos.inicio ? null : 'Elige un horario libre.',
    nombre: validarNombre(datos.nombre),
    correo: validarCorreo(datos.correo),
    nivel: ['inicial', 'intermedio'].includes(datos.nivel) ? null : 'Elige tu nivel actual.',
    mensaje:
      normalizar(datos.mensaje).length > LIMITES.mensajeMax
        ? `El mensaje admite como máximo ${LIMITES.mensajeMax} caracteres.`
        : null,
  };
  return Object.fromEntries(Object.entries(errores).filter(([, mensaje]) => mensaje));
}

/** Cuerpo que espera POST /api/reservas. */
export const aPeticionReserva = (datos) => ({
  mentoriaId: Number(datos.mentoriaId),
  nombre: normalizar(datos.nombre),
  correo: normalizar(datos.correo).toLowerCase(),
  nivel: datos.nivel,
  mensaje: normalizar(datos.mensaje) || null,
  inicio: datos.inicio,
});
