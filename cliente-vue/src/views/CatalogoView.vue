<script setup>
// Catálogo con filtro por categoría. El filtro vive en la URL (?categoria=web) para que se pueda
// compartir y para que Atrás/Adelante funcionen; cada cambio aborta la consulta anterior.
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import EstadoPeticion from '@/components/EstadoPeticion.vue';
import FiltroCategorias from '@/components/FiltroCategorias.vue';
import TarjetaMentoria from '@/components/TarjetaMentoria.vue';
import { usePeticion } from '@/composables/usePeticion.js';
import { mentoriasApi } from '@/services/api.js';
import { CATEGORIAS, etiquetaCategoria } from '@/utils/dominio.js';

const route = useRoute();
const router = useRouter();

const categoria = computed({
  get: () => (typeof route.query.categoria === 'string' ? route.query.categoria : ''),
  set: (valor) => router.replace({ query: valor ? { categoria: valor } : {} }),
});

const catalogo = usePeticion((signal, cat) => mentoriasApi.listar({ categoria: cat, signal }));
const cargar = () => catalogo.ejecutar(categoria.value);
watch(categoria, cargar, { immediate: true });

const resumen = computed(() => {
  const total = catalogo.datos.value?.length ?? 0;
  const area = categoria.value ? ` de ${etiquetaCategoria(categoria.value)}` : '';
  return `${total} ${total === 1 ? 'mentoría' : 'mentorías'}${area}`;
});
</script>

<template>
  <section class="wrap seccion" aria-labelledby="titulo-pagina">
    <h1 id="titulo-pagina" tabindex="-1">Temas de mentoría</h1>
    <p>Elige un área para ver las sesiones disponibles.</p>

    <FiltroCategorias v-model="categoria" :categorias="CATEGORIAS" />

    <EstadoPeticion
      :estado="catalogo.estado.value"
      :error="catalogo.error.value"
      texto-cargando="Cargando mentorías…"
      texto-vacio="No hay mentorías en esta área por ahora."
      @reintentar="cargar"
    >
      <p class="resultado" role="status">Mostrando {{ resumen }}.</p>
      <ul class="grilla" role="list">
        <li v-for="mentoria in catalogo.datos.value" :key="mentoria.id">
          <TarjetaMentoria :mentoria="mentoria" />
        </li>
      </ul>
    </EstadoPeticion>
  </section>
</template>
