<script setup>
// Raíz: estructura de la página y gestión del foco al navegar. Sin lógica de negocio.
import { nextTick, ref } from 'vue';
import { useRouter } from 'vue-router';
import ActualizacionPwa from '@/components/ActualizacionPwa.vue';
import AppHeader from '@/components/AppHeader.vue';
import AvisoConexion from '@/components/AvisoConexion.vue';

const router = useRouter();
const anuncio = ref('');
const principal = ref(null);
let primeraCarga = true;

// En una SPA el navegador no anuncia el cambio de página: se mueve el foco al título
// de la nueva vista (o al contenido principal) y se anuncia el título en una región viva.
router.afterEach(async (to, from, fallo) => {
  if (fallo || primeraCarga) {
    primeraCarga = false;
    return;
  }
  if (to.path === from.path) return; // solo cambió el filtro (?categoria=...)
  await router.isReady();
  await nextTick();
  anuncio.value = to.meta.titulo;
  (document.getElementById('titulo-pagina') ?? document.getElementById('contenido'))?.focus({ preventScroll: true });
});
</script>

<template>
  <a class="salto" href="#contenido" @click.prevent="principal?.focus()">Saltar al contenido</a>
  <AppHeader />
  <AvisoConexion />
  <main id="contenido" ref="principal" tabindex="-1">
    <RouterView />
  </main>
  <footer class="pie">
    <div class="wrap">
      <p>Mentorías de código · Aplicaciones Web, Universidad Politécnica Salesiana.</p>
      <p><a href="https://anthonypilatasig.github.io/mentorias-programacion/">Sitio de la Unidad 1</a> · <a href="https://github.com/AnthonyPilatasig/mentorias-programacion">Código en GitHub</a></p>
    </div>
  </footer>
  <ActualizacionPwa />
  <p class="visually-hidden" aria-live="polite">{{ anuncio }}</p>
</template>
