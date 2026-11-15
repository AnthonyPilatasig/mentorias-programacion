<script setup>
// Grupo de radios nativos con los inicios del día. Los ocupados quedan deshabilitados y tachados.
import { computed } from 'vue';
import { hora } from '@/utils/fechas.js';

const props = defineProps({
  horarios: { type: Array, required: true },
  modelValue: { type: String, default: null },
  error: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);

const libres = computed(() => props.horarios.filter((h) => h.disponible).length);
</script>

<template>
  <fieldset
    id="campo-inicio"
    class="horarios"
    tabindex="-1"
    :aria-describedby="error ? 'campo-inicio-error' : 'campo-inicio-ayuda'"
  >
    <legend>Horario <span aria-hidden="true">*</span></legend>
    <p id="campo-inicio-ayuda" class="campo__ayuda">
      {{ libres }} {{ libres === 1 ? 'horario libre' : 'horarios libres' }}. Hora de Ecuador.
    </p>
    <div class="horarios__grilla">
      <label
        v-for="h in horarios"
        :key="h.inicio"
        class="horario"
        :class="{ 'horario--ocupado': !h.disponible }"
      >
        <input
          type="radio"
          name="inicio"
          :value="h.inicio"
          :checked="h.inicio === modelValue"
          :disabled="!h.disponible"
          @change="emit('update:modelValue', h.inicio)"
        />
        <span>{{ hora(h.inicio) }}<span v-if="!h.disponible" class="visually-hidden"> (no disponible)</span></span>
      </label>
    </div>
    <p v-if="error" id="campo-inicio-error" class="campo__error">Error: {{ error }}</p>
  </fieldset>
</template>
