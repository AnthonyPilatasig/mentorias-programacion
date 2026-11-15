// Fechas en hora de Ecuador (UTC-5 todo el año), igual que la API.
export const ZONA = 'America/Guayaquil';
export const DIAS_MAXIMOS = 60;

const fmtFechaHora = new Intl.DateTimeFormat('es-EC', { dateStyle: 'full', timeStyle: 'short', timeZone: ZONA });
const fmtFechaLarga = new Intl.DateTimeFormat('es-EC', { dateStyle: 'full', timeZone: ZONA });
const fmtHora = new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA });
const fmtIso = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }); // AAAA-MM-DD

export const fechaHora = (iso) => fmtFechaHora.format(new Date(iso));
export const hora = (iso) => fmtHora.format(new Date(iso));

/** "lunes, 16 de noviembre de 2026" para una fecha AAAA-MM-DD (se interpreta en Ecuador). */
export const fechaLarga = (aaaammdd) => fmtFechaLarga.format(new Date(`${aaaammdd}T12:00:00-05:00`));

/** Fecha AAAA-MM-DD en Ecuador, desplazada `dias` días desde `ahora`. */
export const fechaEcuador = (dias = 0, ahora = Date.now()) => fmtIso.format(new Date(ahora + dias * 864e5));

/** true si la fecha AAAA-MM-DD cae en domingo (día sin sesiones). */
export const esDomingo = (aaaammdd) => new Date(`${aaaammdd}T12:00:00Z`).getUTCDay() === 0;

/** Primer día con sesiones a partir de mañana (salta domingos). */
export function primeraFechaDisponible(ahora = Date.now()) {
  for (let dias = 1; dias <= 7; dias++) {
    const fecha = fechaEcuador(dias, ahora);
    if (!esDomingo(fecha)) return fecha;
  }
  return fechaEcuador(1, ahora);
}
