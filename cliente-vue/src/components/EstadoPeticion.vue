<script setup>
// Presenta los estados de una petición: cargando, error y vacío.
// En éxito muestra el contenido por defecto (slot). No hace peticiones: solo las representa.
defineProps({
  estado: { type: String, required: true, validator: (v) => ['inactivo', 'cargando', 'exito', 'vacio', 'error'].includes(v) },
  error: { type: Object, default: null },
  textoCargando: { type: String, default: 'Cargando…' },
  textoVacio: { type: String, default: 'No hay resultados.' },
});
const emit = defineEmits(['reintentar']);
</script>

<template>
  <div class="estado-peticion" :aria-busy="estado === 'cargando'">
    <p v-if="estado === 'cargando'" class="estado estado--cargando" role="status">
      <span class="spinner" aria-hidden="true"></span>{{ textoCargando }}
    </p>

    <div v-else-if="estado === 'error'" class="estado estado--error" role="alert">
      <p>
        <strong>No se pudo completar la petición.</strong>
        {{ error?.message }}
      </p>
      <p v-if="error?.traceId" class="estado__traza">Código de seguimiento: <code>{{ error.traceId }}</code></p>
      <button type="button" class="btn btn--secundario" @click="emit('reintentar')">Reintentar</button>
    </div>

    <div v-else-if="estado === 'vacio'" class="estado estado--vacio" role="status">
      <slot name="vacio">
        <p>{{ textoVacio }}</p>
      </slot>
    </div>

    <slot v-else-if="estado === 'exito'" />
  </div>
</template>
