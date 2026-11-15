<script setup>
// Formulario de reserva. Estado local: los datos del formulario solo le importan a él.
// Contrato: recibe el catálogo por props y emite 'reservada' con la reserva creada (201).
import { computed, nextTick, reactive, ref, watch } from 'vue';
import CampoTexto from './CampoTexto.vue';
import EstadoPeticion from './EstadoPeticion.vue';
import ResumenErrores from './ResumenErrores.vue';
import SelectorHorario from './SelectorHorario.vue';
import { usePeticion } from '@/composables/usePeticion.js';
import { mentoriasApi, reservasApi } from '@/services/api.js';
import { DIAS_MAXIMOS, esDomingo, fechaEcuador, primeraFechaDisponible } from '@/utils/fechas.js';
import { LIMITES, aPeticionReserva, validarReserva } from '@/utils/validacion.js';

const props = defineProps({
  mentorias: { type: Array, required: true },
  mentoriaInicial: { type: Number, default: null },
});
const emit = defineEmits(['reservada']);

const ETIQUETAS = {
  mentoriaId: 'Mentoría',
  fecha: 'Día',
  inicio: 'Horario',
  nombre: 'Nombre completo',
  correo: 'Correo electrónico',
  nivel: 'Tu nivel actual',
  mensaje: '¿Qué quieres lograr?',
};
const IDS = {
  mentoriaId: 'campo-mentoria',
  fecha: 'campo-fecha',
  inicio: 'campo-inicio',
  nombre: 'campo-nombre',
  correo: 'campo-correo',
  nivel: 'nivel-inicial',
  mensaje: 'campo-mensaje',
};

const datosVacios = () => ({
  mentoriaId: props.mentoriaInicial ?? props.mentorias[0]?.id ?? null,
  fecha: primeraFechaDisponible(),
  inicio: null,
  nombre: '',
  correo: '',
  nivel: '',
  mensaje: '',
});

const form = reactive(datosVacios());
const errores = ref({});
const errorGeneral = ref('');
const enviando = ref(false);
const intentoEnviar = ref(false);
const resumen = ref(null);

const fechaMinima = fechaEcuador(0);
const fechaMaxima = fechaEcuador(DIAS_MAXIMOS);

// Horarios del día: cada cambio de mentoría o fecha aborta la consulta anterior.
const horarios = usePeticion(
  (signal, fecha, mentoriaId) => mentoriasApi.horarios({ fecha, mentoriaId, signal }),
  { esVacio: (d) => !d?.horarios?.some((h) => h.disponible) },
);

function cargarHorarios() {
  form.inicio = null;
  if (!form.mentoriaId || !form.fecha || esDomingo(form.fecha)) {
    horarios.cancelar();
    horarios.establecer(null);
    return;
  }
  horarios.ejecutar(form.fecha, form.mentoriaId);
}

watch(() => [form.mentoriaId, form.fecha], cargarHorarios, { immediate: true });
watch(
  () => props.mentoriaInicial,
  (id) => {
    if (id) form.mentoriaId = id;
  },
);

// Después del primer intento, los errores se recalculan mientras la persona corrige.
watch(form, () => {
  if (intentoEnviar.value) errores.value = validarReserva(form);
});

const errorFecha = computed(() =>
  form.fecha && esDomingo(form.fecha) ? 'No hay sesiones los domingos. Elige otro día.' : errores.value.fecha,
);

async function enviar() {
  intentoEnviar.value = true;
  errorGeneral.value = '';
  errores.value = validarReserva(form);
  if (Object.keys(errores.value).length > 0) {
    await nextTick();
    resumen.value?.enfocar();
    return;
  }

  enviando.value = true;
  try {
    const reserva = await reservasApi.crear(aPeticionReserva(form));
    emit('reservada', reserva);
    Object.assign(form, datosVacios(), { mentoriaId: form.mentoriaId });
    intentoEnviar.value = false;
    errores.value = {};
  } catch (error) {
    manejarErrorEnvio(error);
  } finally {
    enviando.value = false;
  }
}

async function manejarErrorEnvio(error) {
  if (error.status === 400 && Object.keys(error.campos).length > 0) {
    // Errores por campo devueltos por la API (RFC 9457, "errors").
    errores.value = Object.fromEntries(Object.entries(error.campos).map(([campo, mensajes]) => [campo, mensajes[0]]));
    await nextTick();
    resumen.value?.enfocar();
    return;
  }
  errorGeneral.value = error.message;
  // 409: alguien tomó ese horario mientras la persona llenaba el formulario. Se recargan los
  // horarios sin mostrar "Elige un horario" encima del aviso del conflicto.
  if (error.status === 409) {
    intentoEnviar.value = false;
    cargarHorarios();
  }
}
</script>

<template>
  <form class="formulario" novalidate :aria-busy="enviando" @submit.prevent="enviar">
    <p class="campo__ayuda">Los campos marcados con asterisco (*) son obligatorios.</p>

    <ResumenErrores
      v-if="Object.keys(errores).length > 0"
      ref="resumen"
      :errores="errores"
      :etiquetas="ETIQUETAS"
      :ids-campos="IDS"
    />

    <div class="formulario__grupo">
      <div class="campo" :class="{ 'campo--error': errores.mentoriaId }">
        <label for="campo-mentoria">Mentoría <span aria-hidden="true">*</span></label>
        <select
          id="campo-mentoria"
          v-model.number="form.mentoriaId"
          :aria-invalid="errores.mentoriaId ? 'true' : undefined"
        >
          <option v-for="m in mentorias" :key="m.id" :value="m.id">{{ m.titulo }} · {{ m.duracionMinutos }} min</option>
        </select>
      </div>

      <div class="campo" :class="{ 'campo--error': errorFecha }">
        <label for="campo-fecha">Día <span aria-hidden="true">*</span></label>
        <input
          id="campo-fecha"
          v-model="form.fecha"
          type="date"
          :min="fechaMinima"
          :max="fechaMaxima"
          required
          :aria-invalid="errorFecha ? 'true' : undefined"
          :aria-describedby="errorFecha ? 'campo-fecha-ayuda campo-fecha-error' : 'campo-fecha-ayuda'"
        />
        <p id="campo-fecha-ayuda" class="campo__ayuda">De lunes a sábado, hasta {{ DIAS_MAXIMOS }} días adelante.</p>
        <p v-if="errorFecha" id="campo-fecha-error" class="campo__error">Error: {{ errorFecha }}</p>
      </div>
    </div>

    <EstadoPeticion
      v-if="form.fecha && !esDomingo(form.fecha)"
      :estado="horarios.estado.value"
      :error="horarios.error.value"
      texto-cargando="Consultando horarios libres…"
      @reintentar="cargarHorarios"
    >
      <template #vacio>
        <p>No quedan horarios libres ese día. Prueba con otra fecha.</p>
      </template>
      <SelectorHorario
        v-model="form.inicio"
        :horarios="horarios.datos.value?.horarios ?? []"
        :error="errores.inicio"
      />
    </EstadoPeticion>

    <div class="formulario__grupo">
      <CampoTexto
        id="campo-nombre"
        v-model="form.nombre"
        etiqueta="Nombre completo"
        autocomplete="name"
        requerido
        :maxlength="LIMITES.nombreMax"
        :error="errores.nombre"
      />
      <CampoTexto
        id="campo-correo"
        v-model="form.correo"
        etiqueta="Correo electrónico"
        tipo="email"
        autocomplete="email"
        requerido
        ayuda="Aquí te llegará la confirmación de la sesión."
        :maxlength="LIMITES.correoMax"
        :error="errores.correo"
      />
    </div>

    <fieldset
      class="campo radios"
      :class="{ 'campo--error': errores.nivel }"
      :aria-describedby="errores.nivel ? 'campo-nivel-error' : undefined"
    >
      <legend>Tu nivel actual <span aria-hidden="true">*</span></legend>
      <label><input id="nivel-inicial" v-model="form.nivel" type="radio" name="nivel" value="inicial" /> Inicial</label>
      <label><input v-model="form.nivel" type="radio" name="nivel" value="intermedio" /> Intermedio</label>
      <p v-if="errores.nivel" id="campo-nivel-error" class="campo__error">Error: {{ errores.nivel }}</p>
    </fieldset>

    <CampoTexto
      id="campo-mensaje"
      v-model="form.mensaje"
      etiqueta="¿Qué quieres lograr?"
      multilinea
      ayuda="Opcional. Por ejemplo: entender herencia antes de mi examen."
      :maxlength="LIMITES.mensajeMax"
      :error="errores.mensaje"
    />

    <p v-if="errorGeneral" class="aviso aviso--error" role="alert">{{ errorGeneral }}</p>

    <button type="submit" class="btn btn--primario" :disabled="enviando">
      {{ enviando ? 'Enviando reserva…' : 'Reservar sesión' }}
    </button>
  </form>
</template>
