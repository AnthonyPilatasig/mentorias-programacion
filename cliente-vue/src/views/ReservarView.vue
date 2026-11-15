<script setup>
// Orquesta la reserva: carga el catálogo, muestra el formulario y, al recibir 'reservada',
// la confirmación. El formulario no sabe nada de rutas ni de lo que pasa después.
import { ref } from 'vue';
import ConfirmacionReserva from '@/components/ConfirmacionReserva.vue';
import EstadoPeticion from '@/components/EstadoPeticion.vue';
import FormularioReserva from '@/components/FormularioReserva.vue';
import { usePeticion } from '@/composables/usePeticion.js';
import { mentoriasApi } from '@/services/api.js';

defineProps({
  mentoriaId: { type: Number, default: null },
});

const catalogo = usePeticion((signal) => mentoriasApi.listar({ signal }));
catalogo.ejecutar();

const reservaCreada = ref(null);
</script>

<template>
  <section class="wrap seccion seccion--estrecha" aria-labelledby="titulo-pagina">
    <h1 id="titulo-pagina" tabindex="-1">Reserva tu sesión</h1>

    <ConfirmacionReserva v-if="reservaCreada" :reserva="reservaCreada" @otra="reservaCreada = null" />

    <EstadoPeticion
      v-else
      :estado="catalogo.estado.value"
      :error="catalogo.error.value"
      texto-cargando="Preparando el formulario…"
      texto-vacio="No hay mentorías disponibles para reservar."
      @reintentar="catalogo.ejecutar()"
    >
      <FormularioReserva
        :mentorias="catalogo.datos.value"
        :mentoria-inicial="mentoriaId"
        @reservada="reservaCreada = $event"
      />
    </EstadoPeticion>
  </section>
</template>
