import { describe, expect, it } from 'vitest';
import { accionesPara, etiquetaCategoria } from '@/utils/dominio.js';
import { esDomingo, fechaEcuador, primeraFechaDisponible } from '@/utils/fechas.js';
import { aPeticionReserva, validarCorreo, validarNombre, validarReserva } from '@/utils/validacion.js';

const valida = {
  mentoriaId: 3,
  fecha: '2026-11-16',
  inicio: '2026-11-16T10:00:00-05:00',
  nombre: '  María   José Andrade ',
  correo: ' Maria@Correo.com ',
  nivel: 'intermedio',
  mensaje: '',
};

describe('validación del formulario (mismas reglas que la API)', () => {
  it('acepta una reserva válida', () => {
    expect(validarReserva(valida)).toEqual({});
  });

  it('informa cada campo faltante', () => {
    expect(Object.keys(validarReserva({}))).toEqual(['mentoriaId', 'fecha', 'inicio', 'nombre', 'correo', 'nivel']);
  });

  it.each([
    ['J', 'entre 3 y 80'],
    ['Ana123', 'solo puede contener letras'],
    ["Ana O'Neil-Pérez", null],
    ['Ñandú Ávila', null],
  ])('nombre %s', (nombre, esperado) => {
    const r = validarNombre(nombre);
    if (esperado) expect(r).toContain(esperado);
    else expect(r).toBeNull();
  });

  it.each([
    ['malo', 'correo válido'],
    ['a@b.c', 'correo válido'],
    ['ana@correo.com', null],
  ])('correo %s', (correo, esperado) => {
    const r = validarCorreo(correo);
    if (esperado) expect(r).toContain(esperado);
    else expect(r).toBeNull();
  });

  it('rechaza domingos y mensajes de más de 500 caracteres', () => {
    const errores = validarReserva({ ...valida, fecha: '2026-11-15', mensaje: 'x'.repeat(501) });
    expect(errores.fecha).toBe('No hay sesiones los domingos.');
    expect(errores.mensaje).toContain('500');
  });

  it('normaliza el cuerpo que se envía a la API', () => {
    expect(aPeticionReserva(valida)).toEqual({
      mentoriaId: 3,
      nombre: 'María José Andrade',
      correo: 'maria@correo.com',
      nivel: 'intermedio',
      mensaje: null,
      inicio: '2026-11-16T10:00:00-05:00',
    });
  });
});

describe('fechas en hora de Ecuador', () => {
  it('detecta domingos', () => {
    expect(esDomingo('2026-11-15')).toBe(true);
    expect(esDomingo('2026-11-16')).toBe(false);
  });

  it('usa la zona de Ecuador aunque el instante UTC ya sea del día siguiente', () => {
    const lunes2330Ecuador = Date.parse('2026-11-17T04:30:00Z'); // lunes 16, 23:30 en UTC-5
    expect(fechaEcuador(0, lunes2330Ecuador)).toBe('2026-11-16');
  });

  it('la primera fecha disponible salta el domingo', () => {
    const sabado = Date.parse('2026-11-14T15:00:00Z');
    expect(primeraFechaDisponible(sabado)).toBe('2026-11-16');
  });
});

describe('dominio', () => {
  it('acciones según las transiciones de la API', () => {
    expect(accionesPara('pendiente').map((a) => a.estado)).toEqual(['confirmada', 'cancelada']);
    expect(accionesPara('confirmada').map((a) => a.estado)).toEqual(['completada', 'cancelada']);
    expect(accionesPara('completada')).toEqual([]);
    expect(accionesPara('cancelada')).toEqual([]);
    expect(accionesPara('desconocido')).toEqual([]);
  });

  it('etiquetas de categoría', () => {
    expect(etiquetaCategoria('java')).toBe('Java y POO');
    expect(etiquetaCategoria('otra')).toBe('otra');
  });
});
