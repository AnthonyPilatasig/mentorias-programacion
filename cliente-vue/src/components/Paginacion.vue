<script setup>
defineProps({
  pagina: { type: Number, required: true },
  totalPaginas: { type: Number, required: true },
  deshabilitada: { type: Boolean, default: false },
});
const emit = defineEmits(['cambiar']);
</script>

<template>
  <nav v-if="totalPaginas > 1" class="paginacion" aria-label="Paginación de reservas">
    <button
      type="button"
      class="btn btn--secundario"
      :disabled="deshabilitada || pagina <= 1"
      @click="emit('cambiar', pagina - 1)"
    >
      Anterior
    </button>
    <p aria-live="polite">Página {{ pagina }} de {{ totalPaginas }}</p>
    <button
      type="button"
      class="btn btn--secundario"
      :disabled="deshabilitada || pagina >= totalPaginas"
      @click="emit('cambiar', pagina + 1)"
    >
      Siguiente
    </button>
  </nav>
</template>
