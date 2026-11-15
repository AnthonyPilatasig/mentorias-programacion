import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import FormularioReserva from '@/components/FormularioReserva.vue';
import { ErrorApi } from '@/services/http.js';
import { mentoriasApi, reservasApi } from '@/services/api.js';

vi.mock('@/services/api.js', () => ({
  mentoriasApi: { horarios: vi.fn() },
  reservasApi: { crear: vi.fn() },
}));

const MENTORIAS = [
  { id: 1, titulo: 'Lógica y algoritmos', duracionMinutos: 60 },
  { id: 3, titulo: 'Programación orientada a objetos', duracionMinutos: 90 },
];
const HORARIOS = {
  horarios: [
    { inicio: '2026-11-16T13:00:00Z', fin: '2026-11-16T14:00:00Z', disponible: true },
    { inicio: '2026-11-16T13:30:00Z', fin: '2026-11-16T14:30:00Z', disponible: false },
  ],
};

async function montar(props = {}) {
  const w = mount(FormularioReserva, { props: { mentorias: MENTORIAS, ...props }, attachTo: document.body });
  await flushPromises();
  return w;
}

async function llenar(w) {
  await w.find('input[name="inicio"]').trigger('change');
  await w.get('#campo-nombre').setValue('Ana Ruiz');
  await w.get('#campo-correo').setValue('ana@correo.com');
  await w.get('#nivel-inicial').setValue(true);
}

beforeEach(() => {
  vi.mocked(mentoriasApi.horarios).mockReset().mockResolvedValue(HORARIOS);
  vi.mocked(reservasApi.crear).mockReset();
});

describe('FormularioReserva', () => {
  it('consulta los horarios de la mentoría inicial y vuelve a consultar al cambiarla', async () => {
    const w = await montar({ mentoriaInicial: 3 });
    expect(mentoriasApi.horarios).toHaveBeenLastCalledWith(expect.objectContaining({ mentoriaId: 3 }));
    await w.get('#campo-mentoria').findAll('option')[0].setSelected();
    await flushPromises();
    expect(mentoriasApi.horarios).toHaveBeenLastCalledWith(expect.objectContaining({ mentoriaId: 1 }));
    w.unmount();
  });

  it('no envía si hay errores y muestra el resumen', async () => {
    const w = await montar();
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(reservasApi.crear).not.toHaveBeenCalled();
    expect(w.get('.resumen-errores').text()).toContain('Nombre completo: Escribe tu nombre completo.');
    expect(document.activeElement).toBe(w.get('.resumen-errores').element);
    w.unmount();
  });

  it('envía el cuerpo normalizado, emite "reservada" y deshabilita el botón mientras espera', async () => {
    let resolver;
    vi.mocked(reservasApi.crear).mockReturnValue(new Promise((r) => (resolver = r)));
    const w = await montar({ mentoriaInicial: 1 });
    await llenar(w);

    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.get('button[type="submit"]').attributes('disabled')).toBeDefined();
    expect(reservasApi.crear).toHaveBeenCalledWith(
      expect.objectContaining({ mentoriaId: 1, nombre: 'Ana Ruiz', correo: 'ana@correo.com', nivel: 'inicial', inicio: HORARIOS.horarios[0].inicio }),
    );

    resolver({ id: 9 });
    await flushPromises();
    expect(w.emitted('reservada')).toEqual([[{ id: 9 }]]);
    expect(w.get('#campo-nombre').element.value).toBe('');
    w.unmount();
  });

  it('muestra junto a cada campo los errores 400 de la API', async () => {
    vi.mocked(reservasApi.crear).mockRejectedValue(new ErrorApi(400, { errors: { correo: ['Correo rechazado por la API.'] } }));
    const w = await montar();
    await llenar(w);
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.get('#campo-correo-error').text()).toBe('Error: Correo rechazado por la API.');
    expect(w.emitted('reservada')).toBeUndefined();
    w.unmount();
  });

  it('409: muestra el conflicto y vuelve a consultar los horarios', async () => {
    vi.mocked(reservasApi.crear).mockRejectedValue(new ErrorApi(409, { detail: 'El horario elegido se cruza con otra reserva.' }));
    const w = await montar();
    await llenar(w);
    const consultasAntes = vi.mocked(mentoriasApi.horarios).mock.calls.length;
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toContain('se cruza con otra reserva');
    expect(vi.mocked(mentoriasApi.horarios).mock.calls.length).toBe(consultasAntes + 1);
    w.unmount();
  });

  it('estado vacío cuando no quedan horarios libres', async () => {
    vi.mocked(mentoriasApi.horarios).mockResolvedValue({ horarios: [{ ...HORARIOS.horarios[1] }] });
    const w = await montar();
    expect(w.text()).toContain('No quedan horarios libres ese día');
    w.unmount();
  });
});
