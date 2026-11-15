import { createRouter, createWebHashHistory } from 'vue-router';
import InicioView from '@/views/InicioView.vue';
import { verificarSesion } from '@/stores/sesion.js';

// Historial con hash (#/ruta): funciona igual en localhost:8080/app/ y en GitHub Pages sin
// reglas de reescritura en el servidor, y el service worker solo necesita servir index.html.
export const routes = [
  { path: '/', name: 'inicio', component: InicioView, meta: { titulo: 'Inicio' } },
  {
    path: '/mentorias',
    name: 'catalogo',
    component: () => import('@/views/CatalogoView.vue'),
    meta: { titulo: 'Mentorías' },
  },
  {
    path: '/mentorias/:id(\\d+)',
    name: 'mentoria',
    component: () => import('@/views/MentoriaView.vue'),
    props: (route) => ({ id: Number(route.params.id) }),
    meta: { titulo: 'Detalle de la mentoría' },
  },
  {
    path: '/reservar',
    name: 'reservar',
    component: () => import('@/views/ReservarView.vue'),
    props: (route) => ({ mentoriaId: Number(route.query.mentoria) || null }),
    meta: { titulo: 'Reservar' },
  },
  {
    path: '/ingresar',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    props: (route) => ({ volver: typeof route.query.volver === 'string' ? route.query.volver : '/panel' }),
    meta: { titulo: 'Ingreso del mentor' },
  },
  {
    path: '/panel',
    name: 'panel',
    component: () => import('@/views/PanelView.vue'),
    meta: { titulo: 'Panel del mentor', requiereSesion: true },
  },
  {
    path: '/:ruta(.*)*',
    name: 'no-encontrado',
    component: () => import('@/views/NoEncontradoView.vue'),
    meta: { titulo: 'Página no encontrada' },
  },
];

/** Guarda de navegación: el panel exige sesión; sin ella se va al ingreso y luego se vuelve. */
export async function guardaSesion(to) {
  if (!to.meta.requiereSesion) return true;
  const usuario = await verificarSesion();
  return usuario ? true : { name: 'login', query: { volver: to.fullPath } };
}

export function crearRouter(history = createWebHashHistory()) {
  const router = createRouter({
    history,
    routes,
    scrollBehavior: (_to, _from, guardada) => guardada ?? { top: 0 },
  });
  router.beforeEach(guardaSesion);
  router.afterEach((to) => {
    document.title = `${to.meta.titulo} · Mentorías de código`;
  });
  return router;
}
