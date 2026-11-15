<script setup>
// Cabecera con menú adaptable: en móvil se colapsa (aria-expanded) y se cierra con Esc.
import { nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { sesion } from '@/stores/sesion.js';

const abierto = ref(false);
const boton = ref(null);
const route = useRoute();

watch(() => route.fullPath, () => (abierto.value = false));

async function cerrarConEsc() {
  if (!abierto.value) return;
  abierto.value = false;
  await nextTick();
  boton.value?.focus();
}
</script>

<template>
  <header class="cabecera" @keydown.esc="cerrarConEsc">
    <div class="wrap cabecera__barra">
      <RouterLink :to="{ name: 'inicio' }" class="marca">
        <span class="marca__logo" aria-hidden="true">&lt;/&gt;</span> Mentorías de código
      </RouterLink>
      <button
        ref="boton"
        type="button"
        class="menu-boton"
        aria-controls="navegacion"
        :aria-expanded="abierto"
        @click="abierto = !abierto"
      >
        Menú
      </button>
      <nav id="navegacion" class="navegacion" :class="{ 'navegacion--abierta': abierto }" aria-label="Principal">
        <ul>
          <li><RouterLink :to="{ name: 'inicio' }">Inicio</RouterLink></li>
          <li><RouterLink :to="{ name: 'catalogo' }">Mentorías</RouterLink></li>
          <li><RouterLink :to="{ name: 'panel' }">{{ sesion.usuario ? 'Panel' : 'Panel del mentor' }}</RouterLink></li>
          <li><RouterLink :to="{ name: 'reservar' }" class="btn btn--primario">Reservar</RouterLink></li>
        </ul>
      </nav>
    </div>
  </header>
</template>
