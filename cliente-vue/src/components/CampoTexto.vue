<script setup>
// Campo con etiqueta, ayuda y error enlazados por aria-describedby. El valor se maneja con v-model.
import { computed } from 'vue';

const modelo = defineModel({ type: String, default: '' });
const props = defineProps({
  id: { type: String, required: true },
  etiqueta: { type: String, required: true },
  tipo: { type: String, default: 'text' },
  ayuda: { type: String, default: '' },
  error: { type: String, default: '' },
  requerido: { type: Boolean, default: false },
  multilinea: { type: Boolean, default: false },
  autocomplete: { type: String, default: 'off' },
  maxlength: { type: Number, default: undefined },
});

const descritoPor = computed(
  () => [props.ayuda && `${props.id}-ayuda`, props.error && `${props.id}-error`].filter(Boolean).join(' ') || undefined,
);
</script>

<template>
  <div class="campo" :class="{ 'campo--error': error }">
    <label :for="id">
      {{ etiqueta }}<span v-if="requerido" aria-hidden="true"> *</span>
    </label>
    <textarea
      v-if="multilinea"
      :id="id"
      v-model="modelo"
      rows="4"
      :maxlength="maxlength"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="descritoPor"
    ></textarea>
    <input
      v-else
      :id="id"
      v-model="modelo"
      :type="tipo"
      :required="requerido"
      :autocomplete="autocomplete"
      :maxlength="maxlength"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="descritoPor"
    />
    <p v-if="ayuda" :id="`${id}-ayuda`" class="campo__ayuda">{{ ayuda }}</p>
    <p v-if="error" :id="`${id}-error`" class="campo__error">Error: {{ error }}</p>
  </div>
</template>
