<script setup>
import { etiquetaCategoria } from '@/utils/dominio.js';

defineProps({
  mentoria: {
    type: Object,
    required: true,
    validator: (m) => typeof m.id === 'number' && typeof m.titulo === 'string',
  },
});
</script>

<template>
  <article class="tarjeta">
    <p class="etiqueta">{{ etiquetaCategoria(mentoria.categoria) }} · {{ mentoria.duracionMinutos }} min</p>
    <h3 class="tarjeta__titulo">
      <RouterLink :to="{ name: 'mentoria', params: { id: mentoria.id } }" class="tarjeta__enlace">
        {{ mentoria.titulo }}
      </RouterLink>
    </h3>
    <p>{{ mentoria.descripcion }}</p>
  </article>
</template>
