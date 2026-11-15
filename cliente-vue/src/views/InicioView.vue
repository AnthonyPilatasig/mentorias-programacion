<script setup>
import { API_URL, MISMO_ORIGEN } from '@/services/http.js';
</script>

<template>
  <section class="hero" aria-labelledby="titulo-pagina">
    <div class="wrap hero__contenido">
      <div>
        <h1 id="titulo-pagina" tabindex="-1">Aprende a programar con alguien que te acompaña paso a paso</h1>
        <p class="hero__texto">
          Mentorías en línea para estudiantes de software que quieren entender la lógica, no solo copiar código.
          Elige un tema, reserva un horario libre y trabajamos sobre tus tareas y proyectos reales.
        </p>
        <div class="hero__acciones">
          <RouterLink :to="{ name: 'reservar' }" class="btn btn--primario">Reservar una sesión</RouterLink>
          <RouterLink :to="{ name: 'catalogo' }" class="btn btn--claro">Ver temas</RouterLink>
        </div>
      </div>
      <pre class="hero__codigo" aria-label="Ejemplo de código Java"><code><span class="c">// Una clase, una responsabilidad</span>
<span class="k">public class</span> Estudiante {
    <span class="k">private</span> String nombre;
    <span class="k">private double</span> promedio;

    <span class="k">public boolean</span> aprueba() {
        <span class="k">return</span> promedio &gt;= 7.0;
    }
}</code></pre>
    </div>
  </section>

  <section class="wrap seccion" aria-labelledby="como-funciona">
    <h2 id="como-funciona">Cómo funciona</h2>
    <ol class="pasos">
      <li><strong>Elige un tema</strong> del catálogo según lo que necesitas reforzar.</li>
      <li><strong>Reserva un horario libre</strong>: la disponibilidad se consulta en vivo a la API.</li>
      <li><strong>Recibe la confirmación</strong>: el mentor revisa y confirma tu sesión desde su panel.</li>
    </ol>
    <p v-if="!MISMO_ORIGEN" class="aviso aviso--info">
      Estás viendo la versión publicada en GitHub Pages. Los datos vienen de la API en
      <code>{{ API_URL }}</code>: ejecútala con <code>docker compose up</code> para reservar. El panel del mentor
      solo funciona en <code>http://localhost:8080/app/</code> porque la cookie de sesión es <em>SameSite=Strict</em>.
    </p>
  </section>
</template>
