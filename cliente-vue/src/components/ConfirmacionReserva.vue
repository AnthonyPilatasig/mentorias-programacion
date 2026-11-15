<script setup>
import { onMounted, ref } from 'vue';
import { fechaHora } from '@/utils/fechas.js';

defineProps({
  reserva: { type: Object, required: true },
});
const emit = defineEmits(['otra']);

// Al aparecer recibe el foco para que el lector de pantalla anuncie el resultado.
const caja = ref(null);
onMounted(() => caja.value?.focus());
</script>

<template>
  <div ref="caja" class="aviso aviso--exito confirmacion" tabindex="-1" role="status">
    <h2>¡Reserva registrada!</h2>
    <p>
      Gracias, {{ reserva.nombre.split(' ')[0] }}. Tu reserva <strong>#{{ reserva.id }}</strong> de
      <strong>{{ reserva.mentoria.titulo }}</strong> para el {{ fechaHora(reserva.inicio) }} quedó
      <strong>pendiente</strong>. Te escribiré a {{ reserva.correo }} cuando la confirme.
    </p>
    <button type="button" class="btn btn--secundario" @click="emit('otra')">Hacer otra reserva</button>
  </div>
</template>
