<script setup>
import { watch } from 'vue';
import EstadoPeticion from '@/components/EstadoPeticion.vue';
import { usePeticion } from '@/composables/usePeticion.js';
import { mentoriasApi } from '@/services/api.js';
import { etiquetaCategoria } from '@/utils/dominio.js';

// El id llega como prop desde el router: la vista no depende de cómo se armó la URL.
const props = defineProps({
  id: { type: Number, required: true },
});

const detalle = usePeticion((signal, id) => mentoriasApi.obtener(id, { signal }));
const cargar = () => detalle.ejecutar(props.id);
watch(() => props.id, cargar, { immediate: true });
</script>

<template>
  <section class="wrap seccion" aria-labelledby="titulo-pagina">
    <p><RouterLink :to="{ name: 'catalogo' }">← Volver a las mentorías</RouterLink></p>

    <!-- Un solo h1 que conserva el foco: solo cambia su texto cuando llegan los datos. -->
    <h1 id="titulo-pagina" tabindex="-1">{{ detalle.datos.value?.titulo ?? 'Detalle de la mentoría' }}</h1>

    <EstadoPeticion
      :estado="detalle.estado.value"
      :error="detalle.error.value"
      texto-cargando="Cargando la mentoría…"
      @reintentar="cargar"
    >
      <template v-if="detalle.datos.value">
        <p class="etiqueta">{{ etiquetaCategoria(detalle.datos.value.categoria) }}</p>
        <p class="detalle__descripcion">{{ detalle.datos.value.descripcion }}</p>
        <dl class="detalle__datos">
          <dt>Duración</dt>
          <dd>{{ detalle.datos.value.duracionMinutos }} minutos</dd>
          <dt>Modalidad</dt>
          <dd>En línea, de lunes a sábado entre 08:00 y 20:00 (hora de Ecuador)</dd>
        </dl>
        <RouterLink :to="{ name: 'reservar', query: { mentoria: detalle.datos.value.id } }" class="btn btn--primario">
          Reservar esta mentoría
        </RouterLink>
      </template>
    </EstadoPeticion>
  </section>
</template>
