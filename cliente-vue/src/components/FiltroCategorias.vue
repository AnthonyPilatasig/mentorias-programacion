<script setup>
// Botones de filtro con aria-pressed. Componente controlado: recibe el valor y emite el nuevo.
defineProps({
  categorias: { type: Array, required: true },
  modelValue: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);
</script>

<template>
  <div class="filtros" role="group" aria-label="Filtrar mentorías por área">
    <button
      v-for="categoria in categorias"
      :key="categoria.valor || 'todas'"
      type="button"
      class="chip"
      :aria-pressed="categoria.valor === modelValue"
      @click="emit('update:modelValue', categoria.valor)"
    >
      {{ categoria.etiqueta }}
    </button>
  </div>
</template>
