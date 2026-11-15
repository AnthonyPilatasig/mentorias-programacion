<script setup>
// Tarjeta de una reserva del panel. No llama a la API: emite la intención y el panel decide.
import { computed, ref } from 'vue';
import { ESTADOS, accionesPara } from '@/utils/dominio.js';
import { fechaHora } from '@/utils/fechas.js';

const props = defineProps({
  reserva: { type: Object, required: true },
  ocupada: { type: Boolean, default: false },
});
const emit = defineEmits(['cambiar-estado']);

const acciones = computed(() => accionesPara(props.reserva.estado));
const confirmandoCancelacion = ref(false);
const tituloId = computed(() => `reserva-${props.reserva.id}-titulo`);

function elegir(estado) {
  if (estado === 'cancelada' && !confirmandoCancelacion.value) {
    confirmandoCancelacion.value = true;
    return;
  }
  confirmandoCancelacion.value = false;
  emit('cambiar-estado', estado);
}
</script>

<template>
  <article class="tarjeta reserva" :aria-labelledby="tituloId" :aria-busy="ocupada">
    <header class="reserva__cabecera">
      <h3 :id="tituloId" class="tarjeta__titulo">#{{ reserva.id }} · {{ reserva.mentoria.titulo }}</h3>
      <span class="insignia" :class="`insignia--${reserva.estado}`">{{ ESTADOS[reserva.estado] }}</span>
    </header>

    <dl class="reserva__datos">
      <dt>Cuándo</dt>
      <dd>{{ fechaHora(reserva.inicio) }} ({{ reserva.mentoria.duracionMinutos }} min)</dd>
      <dt>Estudiante</dt>
      <dd>{{ reserva.nombre }} · <a :href="`mailto:${reserva.correo}`">{{ reserva.correo }}</a></dd>
      <dt>Nivel</dt>
      <dd>{{ reserva.nivel }}</dd>
      <template v-if="reserva.mensaje">
        <dt>Objetivo</dt>
        <dd>{{ reserva.mensaje }}</dd>
      </template>
      <dt>Versión</dt>
      <dd>{{ reserva.version }}</dd>
    </dl>

    <div v-if="acciones.length" class="reserva__acciones">
      <p v-if="confirmandoCancelacion" :id="`reserva-${reserva.id}-aviso`" class="campo__ayuda">
        ¿Seguro que quieres cancelar? El horario quedará libre.
      </p>
      <template v-for="accion in acciones" :key="accion.estado">
        <button
          type="button"
          class="btn"
          :class="accion.estado === 'cancelada' ? 'btn--peligro' : 'btn--primario'"
          :disabled="ocupada"
          :aria-describedby="accion.estado === 'cancelada' && confirmandoCancelacion ? `reserva-${reserva.id}-aviso` : undefined"
          @click="elegir(accion.estado)"
        >
          {{ accion.estado === 'cancelada' && confirmandoCancelacion ? 'Sí, cancelar' : accion.etiqueta }}
          <span class="visually-hidden"> la reserva {{ reserva.id }}</span>
        </button>
      </template>
      <button
        v-if="confirmandoCancelacion"
        type="button"
        class="btn btn--secundario"
        @click="confirmandoCancelacion = false"
      >
        No, mantener
      </button>
    </div>
  </article>
</template>
