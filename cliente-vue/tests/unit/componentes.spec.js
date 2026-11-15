import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import CampoTexto from '@/components/CampoTexto.vue';
import EstadoPeticion from '@/components/EstadoPeticion.vue';
import FiltroCategorias from '@/components/FiltroCategorias.vue';
import Paginacion from '@/components/Paginacion.vue';
import SelectorHorario from '@/components/SelectorHorario.vue';
import TarjetaReserva from '@/components/TarjetaReserva.vue';
import { CATEGORIAS } from '@/utils/dominio.js';

const reserva = (cambios = {}) => ({
  id: 6,
  mentoria: { id: 3, titulo: 'Programación orientada a objetos', duracionMinutos: 90 },
  nombre: 'Sofía Paredes',
  correo: 'sofia@correo.com',
  nivel: 'intermedio',
  mensaje: 'Polimorfismo',
  inicio: '2026-11-16T15:00:00Z',
  estado: 'pendiente',
  version: 1,
  ...cambios,
});

describe('EstadoPeticion', () => {
  it('cargando: role=status y aria-busy', () => {
    const w = mount(EstadoPeticion, { props: { estado: 'cargando', textoCargando: 'Cargando…' } });
    expect(w.get('[role="status"]').text()).toContain('Cargando…');
    expect(w.get('.estado-peticion').attributes('aria-busy')).toBe('true');
  });

  it('error: role=alert, traceId y evento reintentar', async () => {
    const w = mount(EstadoPeticion, { props: { estado: 'error', error: { message: 'Falló', traceId: 'abc' } } });
    expect(w.get('[role="alert"]').text()).toContain('Falló');
    expect(w.text()).toContain('abc');
    await w.get('button').trigger('click');
    expect(w.emitted('reintentar')).toHaveLength(1);
  });

  it('vacío usa el slot "vacio" y éxito el slot por defecto', () => {
    const vacio = mount(EstadoPeticion, { props: { estado: 'vacio' }, slots: { vacio: '<p>Nada</p>' } });
    expect(vacio.text()).toBe('Nada');
    const exito = mount(EstadoPeticion, { props: { estado: 'exito' }, slots: { default: '<p>Datos</p>' } });
    expect(exito.text()).toBe('Datos');
  });
});

describe('FiltroCategorias', () => {
  it('marca la categoría activa con aria-pressed y emite la elegida sin mutar props', async () => {
    const w = mount(FiltroCategorias, { props: { categorias: CATEGORIAS, modelValue: 'java' } });
    const botones = w.findAll('button');
    expect(botones.map((b) => b.attributes('aria-pressed'))).toEqual(['false', 'false', 'true', 'false', 'false']);
    await botones[3].trigger('click');
    expect(w.emitted('update:modelValue')).toEqual([['web']]);
    expect(w.props('modelValue')).toBe('java');
  });
});

describe('SelectorHorario', () => {
  const horarios = [
    { inicio: '2026-11-16T13:00:00Z', fin: '2026-11-16T14:00:00Z', disponible: true },
    { inicio: '2026-11-16T13:30:00Z', fin: '2026-11-16T14:30:00Z', disponible: false },
  ];

  it('deshabilita los ocupados, los anuncia y cuenta los libres', () => {
    const w = mount(SelectorHorario, { props: { horarios, modelValue: null } });
    const radios = w.findAll('input[type="radio"]');
    expect(radios[0].attributes('disabled')).toBeUndefined();
    expect(radios[1].attributes('disabled')).toBeDefined();
    expect(w.text()).toContain('08:30 (no disponible)');
    expect(w.text()).toContain('1 horario libre');
  });

  it('emite el inicio ISO elegido', async () => {
    const w = mount(SelectorHorario, { props: { horarios, modelValue: null } });
    await w.find('input[type="radio"]').trigger('change');
    expect(w.emitted('update:modelValue')).toEqual([['2026-11-16T13:00:00Z']]);
  });

  it('enlaza el error con aria-describedby', () => {
    const w = mount(SelectorHorario, { props: { horarios, modelValue: null, error: 'Elige un horario libre.' } });
    expect(w.get('fieldset').attributes('aria-describedby')).toBe('campo-inicio-error');
  });
});

describe('CampoTexto', () => {
  it('asocia label, ayuda y error, y marca aria-invalid', async () => {
    const w = mount(CampoTexto, {
      props: { id: 'c', etiqueta: 'Correo', ayuda: 'Ayuda', error: 'Malo', modelValue: '', 'onUpdate:modelValue': () => {} },
    });
    expect(w.get('label').attributes('for')).toBe('c');
    const input = w.get('input');
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(input.attributes('aria-describedby')).toBe('c-ayuda c-error');
    await input.setValue('x');
    expect(w.emitted('update:modelValue')).toEqual([['x']]);
  });
});

describe('TarjetaReserva', () => {
  it('solo ofrece las transiciones válidas del estado', () => {
    const pendiente = mount(TarjetaReserva, { props: { reserva: reserva() } });
    expect(pendiente.findAll('button').map((b) => b.text().replace(/\s+/g, ' '))).toEqual(['Confirmar la reserva 6', 'Cancelar la reserva 6']);

    const completada = mount(TarjetaReserva, { props: { reserva: reserva({ estado: 'completada' }) } });
    expect(completada.findAll('button')).toHaveLength(0);
  });

  it('emite cambiar-estado y pide confirmación antes de cancelar', async () => {
    const w = mount(TarjetaReserva, { props: { reserva: reserva() } });
    await w.findAll('button')[0].trigger('click');
    expect(w.emitted('cambiar-estado')).toEqual([['confirmada']]);

    await w.findAll('button')[1].trigger('click'); // primer clic en Cancelar: solo pregunta
    expect(w.emitted('cambiar-estado')).toHaveLength(1);
    expect(w.text()).toContain('¿Seguro que quieres cancelar?');
    await w.findAll('button')[1].trigger('click'); // "Sí, cancelar"
    expect(w.emitted('cambiar-estado')[1]).toEqual(['cancelada']);
  });

  it('deshabilita las acciones mientras la reserva se actualiza', () => {
    const w = mount(TarjetaReserva, { props: { reserva: reserva(), ocupada: true } });
    expect(w.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true);
    expect(w.get('article').attributes('aria-busy')).toBe('true');
  });
});

describe('Paginacion', () => {
  it('limita los extremos y emite la página pedida', async () => {
    const w = mount(Paginacion, { props: { pagina: 1, totalPaginas: 3 } });
    const [anterior, siguiente] = w.findAll('button');
    expect(anterior.attributes('disabled')).toBeDefined();
    await siguiente.trigger('click');
    expect(w.emitted('cambiar')).toEqual([[2]]);
    expect(w.text()).toContain('Página 1 de 3');
  });

  it('no se muestra con una sola página', () => {
    expect(mount(Paginacion, { props: { pagina: 1, totalPaginas: 1 } }).find('nav').exists()).toBe(false);
  });
});
