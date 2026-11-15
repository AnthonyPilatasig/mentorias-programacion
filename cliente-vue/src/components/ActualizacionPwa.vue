<script setup>
// Registro del service worker con aviso de actualización (registerType: 'prompt'):
// la versión nueva no se activa a mitad de una reserva; la persona decide cuándo recargar.
import { watch } from 'vue';
import { useRegisterSW } from 'virtual:pwa-register/vue';

const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW();

// El aviso informativo se retira solo; el de actualización espera la decisión de la persona.
watch(offlineReady, (listo) => {
  if (listo) setTimeout(() => (offlineReady.value = false), 6000);
});

function cerrar() {
  offlineReady.value = false;
  needRefresh.value = false;
}
</script>

<template>
  <div role="status" class="pwa-region">
    <div v-if="offlineReady || needRefresh" class="pwa-aviso">
      <p v-if="needRefresh">Hay una versión nueva de la aplicación.</p>
      <p v-else>La aplicación está lista para abrirse sin conexión.</p>
      <div class="pwa-aviso__acciones">
        <button v-if="needRefresh" type="button" class="btn btn--primario" @click="updateServiceWorker(true)">
          Actualizar
        </button>
        <button type="button" class="btn btn--secundario" @click="cerrar">
          {{ needRefresh ? 'Más tarde' : 'Entendido' }}
        </button>
      </div>
    </div>
  </div>
</template>
