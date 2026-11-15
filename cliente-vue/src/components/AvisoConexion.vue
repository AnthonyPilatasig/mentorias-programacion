<script setup>
import { useEnLinea } from '@/composables/useEnLinea.js';

const enLinea = useEnLinea();
</script>

<template>
  <div role="status" class="aviso-conexion-region">
    <p v-if="!enLinea" class="aviso-conexion">
      Sin conexión. Puedes revisar el catálogo guardado; reservar y el panel necesitan internet.
    </p>
  </div>
</template>
