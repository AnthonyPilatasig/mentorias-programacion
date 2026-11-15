<template>
  <section class="wrap seccion" aria-labelledby="titulo-pagina">
    <h1 id="titulo-pagina" tabindex="-1">Página no encontrada</h1>
    <p>La dirección que abriste no existe en la aplicación.</p>
    <RouterLink :to="{ name: 'inicio' }" class="btn btn--primario">Ir al inicio</RouterLink>
  </section>
</template>
