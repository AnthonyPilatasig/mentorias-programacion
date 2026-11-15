<script setup>
// Resumen de errores accesible: recibe el foco al enviar y enlaza a cada campo.
// Los enlaces mueven el foco con JavaScript porque el router usa el hash (#/ruta).
import { ref } from 'vue';

defineProps({
  errores: { type: Object, required: true },
  etiquetas: { type: Object, required: true },
  idsCampos: { type: Object, required: true },
});

const caja = ref(null);

function irA(id) {
  const campo = document.getElementById(id);
  campo?.focus();
  campo?.scrollIntoView({ block: 'center' });
}

defineExpose({ enfocar: () => caja.value?.focus() });
</script>

<template>
  <div ref="caja" class="resumen-errores" tabindex="-1" role="alert" aria-labelledby="resumen-errores-titulo">
    <h3 id="resumen-errores-titulo">Revisa estos campos</h3>
    <ul>
      <li v-for="(mensaje, campo) in errores" :key="campo">
        <a :href="`#${idsCampos[campo]}`" @click.prevent="irA(idsCampos[campo])">
          {{ etiquetas[campo] ?? campo }}: {{ mensaje }}
        </a>
      </li>
    </ul>
  </div>
</template>
