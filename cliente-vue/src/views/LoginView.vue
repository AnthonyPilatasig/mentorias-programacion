<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import CampoTexto from '@/components/CampoTexto.vue';
import { MISMO_ORIGEN } from '@/services/http.js';
import { iniciarSesion } from '@/stores/sesion.js';

const props = defineProps({
  volver: { type: String, default: '/panel' },
});

const router = useRouter();
const form = reactive({ correo: '', password: '' });
const errores = ref({});
const errorGeneral = ref('');
const enviando = ref(false);

async function ingresar() {
  errorGeneral.value = '';
  errores.value = {
    ...(form.correo.trim() ? {} : { correo: 'Escribe tu correo.' }),
    ...(form.password ? {} : { password: 'Escribe tu contraseña.' }),
  };
  if (Object.keys(errores.value).length > 0) {
    document.getElementById(errores.value.correo ? 'login-correo' : 'login-password')?.focus();
    return;
  }

  enviando.value = true;
  try {
    await iniciarSesion(form.correo, form.password);
    // Solo rutas internas: evita redirecciones abiertas con ?volver=https://...
    router.replace(props.volver.startsWith('/') && !props.volver.startsWith('//') ? props.volver : '/panel');
  } catch (error) {
    form.password = '';
    errorGeneral.value =
      error.status === 401 ? 'Correo o contraseña incorrectos.' : error.message;
  } finally {
    enviando.value = false;
  }
}
</script>

<template>
  <section class="wrap seccion seccion--estrecha" aria-labelledby="titulo-pagina">
    <h1 id="titulo-pagina" tabindex="-1">Ingreso del mentor</h1>

    <p v-if="!MISMO_ORIGEN" class="aviso aviso--info">
      El panel solo está disponible al ejecutar el proyecto con Docker en
      <code>http://localhost:8080/app/</code>: la cookie de sesión es <em>HttpOnly</em> y <em>SameSite=Strict</em>,
      así que el navegador no la envía desde otro dominio.
    </p>

    <form v-else class="formulario" novalidate :aria-busy="enviando" @submit.prevent="ingresar">
      <CampoTexto
        id="login-correo"
        v-model="form.correo"
        etiqueta="Correo"
        tipo="email"
        autocomplete="username"
        requerido
        :error="errores.correo"
      />
      <CampoTexto
        id="login-password"
        v-model="form.password"
        etiqueta="Contraseña"
        tipo="password"
        autocomplete="current-password"
        requerido
        :error="errores.password"
      />
      <p v-if="errorGeneral" class="aviso aviso--error" role="alert">{{ errorGeneral }}</p>
      <button type="submit" class="btn btn--primario" :disabled="enviando">
        {{ enviando ? 'Ingresando…' : 'Ingresar' }}
      </button>
    </form>
  </section>
</template>
