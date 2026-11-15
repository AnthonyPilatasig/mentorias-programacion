import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory } from 'vue-router';
import { crearRouter, guardaSesion } from '@/router/index.js';
import { verificarSesion } from '@/stores/sesion.js';

vi.mock('@/stores/sesion.js', () => ({ verificarSesion: vi.fn() }));

beforeEach(() => vi.mocked(verificarSesion).mockReset());

describe('router', () => {
  it('las rutas públicas no consultan la sesión', async () => {
    expect(await guardaSesion({ meta: {} })).toBe(true);
    expect(verificarSesion).not.toHaveBeenCalled();
  });

  it('sin sesión, el panel redirige al ingreso conservando a dónde volver', async () => {
    vi.mocked(verificarSesion).mockResolvedValue(null);
    const router = crearRouter(createMemoryHistory());
    await router.push('/panel?estado=pendiente');
    expect(router.currentRoute.value.name).toBe('login');
    expect(router.currentRoute.value.query.volver).toBe('/panel?estado=pendiente');
  });

  it('con sesión, entra al panel y actualiza el título del documento', async () => {
    vi.mocked(verificarSesion).mockResolvedValue({ id: 1, nombre: 'Mentor' });
    const router = crearRouter(createMemoryHistory());
    await router.push('/panel');
    expect(router.currentRoute.value.name).toBe('panel');
    expect(document.title).toBe('Panel del mentor · Mentorías de código');
  });

  it('pasa el id de la mentoría como número por props', () => {
    const router = crearRouter(createMemoryHistory());
    const ruta = router.resolve('/mentorias/3');
    const props = ruta.matched[0].props.default(ruta);
    expect(props).toEqual({ id: 3 });
  });

  it('una ruta desconocida cae en la vista 404', () => {
    const router = crearRouter(createMemoryHistory());
    expect(router.resolve('/no-existe').name).toBe('no-encontrado');
  });
});
