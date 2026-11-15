<script setup>
// Panel del mentor: lista paginada con filtro por estado y cambios de estado con If-Match.
// El filtro y la página viven en la URL; cada cambio aborta la consulta anterior.
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import EstadoPeticion from '@/components/EstadoPeticion.vue';
import Paginacion from '@/components/Paginacion.vue';
import TarjetaReserva from '@/components/TarjetaReserva.vue';
import { usePeticion } from '@/composables/usePeticion.js';
import { reservasApi } from '@/services/api.js';
import { cerrarSesion, sesion, sesionExpirada } from '@/stores/sesion.js';
import { ESTADOS } from '@/utils/dominio.js';

const TAMANO_PAGINA = 5;
const route = useRoute();
const router = useRouter();

const filtro = computed(() => ({
  estado: ESTADOS[route.query.estado] ? route.query.estado : '',
  pagina: Math.max(1, Number.parseInt(route.query.pagina, 10) || 1),
}));

function irA(cambios) {
  const siguiente = { ...filtro.value, ...cambios };
  router.replace({
    query: {
      ...(siguiente.estado ? { estado: siguiente.estado } : {}),
      ...(siguiente.pagina > 1 ? { pagina: String(siguiente.pagina) } : {}),
    },
  });
}

const reservas = usePeticion((signal, f) => reservasApi.listar({ ...f, tamano: TAMANO_PAGINA, signal }));
const cargar = () => reservas.ejecutar(filtro.value);
watch(filtro, cargar, { immediate: true });

// Una respuesta 401 en cualquier momento significa que la sesión ya no es válida.
watch(reservas.error, (error) => {
  if (error?.status === 401) expulsar();
});

function expulsar() {
  sesionExpirada();
  router.replace({ name: 'login', query: { volver: route.fullPath } });
}

const ocupadaId = ref(null);
const aviso = ref({ tipo: 'info', texto: '' });

async function cambiarEstado(reserva, estado) {
  ocupadaId.value = reserva.id;
  aviso.value = { tipo: 'info', texto: '' };
  try {
    const actualizada = await reservasApi.cambiarEstado(reserva, estado);
    const pagina = reservas.datos.value;
    reservas.establecer({ ...pagina, items: pagina.items.map((r) => (r.id === actualizada.id ? actualizada : r)) });
    aviso.value = { tipo: 'exito', texto: `Reserva #${actualizada.id} ahora está ${ESTADOS[actualizada.estado].toLowerCase()}.` };
  } catch (error) {
    if (error.status === 401) return expulsar();
    // 412: otra pestaña o persona modificó la reserva (ETag viejo). 409: transición ya no válida.
    const recargar = error.status === 412 || error.status === 409 || error.status === 404;
    aviso.value = {
      tipo: 'error',
      texto: recargar ? `${error.message} Se recargó la lista con los datos actuales.` : error.message,
    };
    if (recargar) cargar();
  } finally {
    ocupadaId.value = null;
  }
}

async function salir() {
  await cerrarSesion().catch(() => {});
  router.push({ name: 'inicio' });
}
</script>

<template>
  <section class="wrap seccion" aria-labelledby="titulo-pagina">
    <div class="panel__cabecera">
      <div>
        <h1 id="titulo-pagina" tabindex="-1">Reservas</h1>
        <p v-if="sesion.usuario" class="campo__ayuda">
          Sesión de {{ sesion.usuario.nombre }} ({{ sesion.usuario.correo }}).
          <template v-if="reservas.datos.value">{{ reservas.datos.value.total }} reservas en total.</template>
        </p>
      </div>
      <div class="panel__controles">
        <div class="campo">
          <label for="filtro-estado">Estado</label>
          <select
            id="filtro-estado"
            :value="filtro.estado"
            @change="irA({ estado: $event.target.value, pagina: 1 })"
          >
            <option value="">Todos</option>
            <option v-for="(etiqueta, valor) in ESTADOS" :key="valor" :value="valor">{{ etiqueta }}</option>
          </select>
        </div>
        <button type="button" class="btn btn--secundario" @click="salir">Cerrar sesión</button>
      </div>
    </div>

    <p role="status" class="aviso-region">
      <span v-if="aviso.texto" class="aviso" :class="`aviso--${aviso.tipo}`">{{ aviso.texto }}</span>
    </p>

    <EstadoPeticion
      :estado="reservas.estado.value"
      :error="reservas.error.value"
      texto-cargando="Cargando reservas…"
      @reintentar="cargar"
    >
      <template #vacio>
        <p>No hay reservas {{ filtro.estado ? `en estado «${ESTADOS[filtro.estado].toLowerCase()}»` : 'todavía' }}.</p>
      </template>
      <ul class="lista-reservas" role="list">
        <li v-for="reserva in reservas.datos.value.items" :key="reserva.id">
          <TarjetaReserva
            :reserva="reserva"
            :ocupada="ocupadaId === reserva.id"
            @cambiar-estado="cambiarEstado(reserva, $event)"
          />
        </li>
      </ul>
    </EstadoPeticion>

    <Paginacion
      v-if="reservas.datos.value"
      :pagina="reservas.datos.value.pagina"
      :total-paginas="reservas.datos.value.totalPaginas"
      :deshabilitada="reservas.cargando.value"
      @cambiar="irA({ pagina: $event })"
    />
  </section>
</template>
