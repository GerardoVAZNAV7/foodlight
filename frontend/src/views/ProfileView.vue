<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab">
      <div class="row g16">
        <span class="av xl">{{ iniciales(nombreCompleto) }}</span>
        <div class="col g4"><h1>{{ nombreCompleto }}</h1><p class="mut">{{ store.hasProfile ? store.authUser?.email : 'Completa tus datos para usar el semáforo' }}</p></div>
      </div>
      <router-link v-if="store.hasProfile" to="/semaforo" class="bt sec"><Icono n="semaforo" />Ver mi semáforo</router-link>
    </div>

    <div class="dos">
      <form class="col g16" novalidate @submit.prevent="saveProfile">
        <section class="pn">
          <h2>Mis datos</h2>
          <div class="campos">
            <div class="field">
              <label for="fecha_nacimiento">Fecha de nacimiento</label>
              <input id="fecha_nacimiento" v-model="form.fecha_nacimiento" type="date" class="inp" :class="{ mal: errors.fecha_nacimiento }" :max="fechaMaxima" :min="fechaMinima" @blur="v('fecha_nacimiento')" />
              <span v-if="errors.fecha_nacimiento" class="hp errt">{{ errors.fecha_nacimiento }}</span>
              <span v-else-if="edadCalculada !== null" class="hp">{{ edadCalculada }} años</span>
            </div>
            <div class="field">
              <label for="sexo">Sexo</label>
              <select id="sexo" v-model="form.sexo" class="inp" :class="{ mal: errors.sexo }" @blur="v('sexo')"><option value="" disabled>Seleccionar</option><option value="M">Masculino</option><option value="F">Femenino</option></select>
              <span v-if="errors.sexo" class="hp errt">{{ errors.sexo }}</span>
            </div>
            <div class="field">
              <label for="peso">Peso (kg)</label>
              <input id="peso" v-model.number="form.peso" type="number" step="0.1" min="20" max="300" class="inp" :class="{ mal: errors.peso }" @blur="v('peso')" />
              <span v-if="errors.peso" class="hp errt">{{ errors.peso }}</span>
            </div>
            <div class="field">
              <label for="estatura">Estatura (cm)</label>
              <input id="estatura" v-model.number="form.estatura" type="number" min="50" max="250" class="inp" :class="{ mal: errors.estatura }" @blur="v('estatura')" />
              <span v-if="errors.estatura" class="hp errt">{{ errors.estatura }}</span>
            </div>
            <div class="field todo">
              <label for="actividad">Actividad física</label>
              <select id="actividad" v-model="form.actividad" class="inp"><option v-for="a in ACTIVIDAD" :key="a.v" :value="a.v">{{ a.t }}</option></select>
            </div>
          </div>
        </section>
        <section class="pn">
          <div class="col g4"><h2>Mis padecimientos</h2><p class="mut">El semáforo se ajusta a lo que marques aquí.</p></div>
          <div class="col g8">
            <Opcion v-for="d in diseases" :key="d" v-model="form.condiciones[d]" :icono="PADECIMIENTOS[d].icono">{{ PADECIMIENTOS[d].nombre }}</Opcion>
          </div>
          <p class="row g8 top s mut"><Icono n="info" :s="18" /><span>El sobrepeso y la obesidad se calculan con tu peso y estatura. <template v-if="imc !== '—'">Tu IMC es {{ imc }}: {{ imcLabel.toLowerCase() }}.</template></span></p>
        </section>
        <div class="row g16 wrap end">
          <span v-if="isDirty" class="mut" role="status">Tienes cambios sin guardar</span>
          <button type="submit" class="bt pri" :disabled="saving"><Icono v-if="saving" n="loader-circle" class="girar" />{{ saving ? 'Guardando...' : 'Guardar perfil' }}</button>
        </div>
      </form>

      <div class="col g16">
        <section class="pn">
          <h2>Mi meta diaria</h2>
          <div v-if="metaVista !== '—'" class="col g4"><div class="row g8 base"><span class="num">{{ num(metaVista) }}</span><span class="mut">kcal</span></div><span class="s mut">{{ store.profile?.dieta ? 'De tu dieta: ' + store.profile.dieta.nombre : 'Estimada con tu edad, peso, estatura y actividad' }}</span></div>
          <p v-else class="mut">Llena tus datos para calcularla.</p>
          <div v-if="tmbPreview !== '—' || imc !== '—'" class="datos"><Dato titulo="IMC" :nota="imcLabel">{{ imc }}</Dato><Dato v-if="tmbPreview !== '—'" titulo="En reposo" nota="kcal al día">{{ num(tmbPreview) }}</Dato></div>
        </section>

        <section v-if="store.hasProfile" class="pn">
          <h2>Mi especialista</h2>
          <template v-if="especialistaInfo">
            <div class="row g12"><span class="av">{{ iniciales(especialistaInfo.nombre) }}</span><span class="col fx"><b>{{ especialistaInfo.nombre || 'Especialista' }}</b><span v-if="especialistaInfo.especialidad" class="s mut">{{ especialistaInfo.especialidad }}</span></span></div>
            <p v-if="especialistaInfo.descripcion">{{ especialistaInfo.descripcion }}</p>
            <ul class="col g8">
              <li v-if="especialistaInfo.telefono"><a :href="'tel:' + especialistaInfo.telefono.replace(/\s/g, '')" class="row g12 liga"><Icono n="phone" />{{ especialistaInfo.telefono }}</a></li>
              <li v-if="especialistaInfo.institucion" class="row g12"><Icono n="building-2" class="bc" />{{ especialistaInfo.institucion }}</li>
              <li v-if="especialistaInfo.cedula" class="row g12"><Icono n="id-card" class="bc" />Cédula {{ especialistaInfo.cedula }}</li>
            </ul>
          </template>
          <p v-else class="mut">{{ cargandoEspecialista ? 'Cargando...' : 'Aún no tienes un especialista asignado.' }}</p>
        </section>

        <section v-if="store.hasProfile" class="pn">
          <h2>Mis dietas</h2>
          <p v-if="loadingDietas" class="mut">Cargando...</p>
          <p v-else-if="!dietas.length" class="mut">Aún no tienes dietas asignadas.</p>
          <template v-for="(d, i) in dietas" v-else :key="d.id"><hr v-if="i" class="hr" /><Dieta :d="d" /></template>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, computed, watch, nextTick } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { supabase } from '@/services/supabase'
import { ACTIVIDAD, PADECIMIENTOS, iniciales, num } from '@/utils/etiquetas'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Dato from '@/components/Dato.vue'
import Dieta from '@/components/Dieta.vue'
import Opcion from '@/components/Opcion.vue'

const store = useUserStore()
const saving = ref(false)
const isDirty = ref(false)
const toast = reactive({ show: false, message: '', type: 'success' })
const dietas = ref([])
const loadingDietas = ref(false)
const especialistaInfo = ref(null)
const cargandoEspecialista = ref(false)

const diseases = ['diabetes_t2', 'hipertension', 'celiaquía']

// ── Nombre desde profiles (con fallback) ─────────────────────────────────────
const nombreCompleto = computed(() => {
  if (store.profile?.nombre?.trim()) return store.profile.nombre.trim()
  if (store.authUser?.name?.trim()) return store.authUser.name.trim()
  return store.authUser?.email?.split('@')[0] || '—'
})

// ── Límites para el input de fecha ───────────────────────────────────────────
const fechaMaxima = computed(() => {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 1)
  return d.toISOString().split('T')[0]
})
const fechaMinima = computed(() => {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 120)
  return d.toISOString().split('T')[0]
})

// ── Inicializar form desde el store ──────────────────────────────────────────
const defaultForm = () => ({
  fecha_nacimiento: store.profile?.fecha_nacimiento || '',
  sexo:      store.profile?.sexo      || '',
  peso:      store.profile?.peso      || '',
  estatura:  store.profile?.estatura  || '',
  actividad: store.profile?.actividad || '1.375',
  condiciones: {
    celiaquía:    store.profile?.condiciones?.celiaquía    || false,
    hipertension: store.profile?.condiciones?.hipertension || false,
    diabetes_t2:  store.profile?.condiciones?.diabetes_t2  || false,
  }
})

const form = reactive(defaultForm())
const errors = reactive({ fecha_nacimiento: '', sexo: '', peso: '', estatura: '' })

// Recalcular form si el perfil se carga después del montaje
watch(() => store.profile, (p) => {
  if (!p) return
  form.fecha_nacimiento = p.fecha_nacimiento || ''
  form.sexo      = p.sexo      || ''
  form.peso      = p.peso      || ''
  form.estatura  = p.estatura  || ''
  form.actividad = p.actividad || '1.375'
  form.condiciones.celiaquía    = p.condiciones?.celiaquía    || false
  form.condiciones.hipertension = p.condiciones?.hipertension || false
  form.condiciones.diabetes_t2  = p.condiciones?.diabetes_t2  || false
  nextTick(() => { isDirty.value = false })   // llenar el formulario no cuenta como cambio
  cargarDietas()
  cargarEspecialista()
}, { immediate: true })

watch(form, () => { isDirty.value = true }, { deep: true })

// ── Edad calculada en tiempo real ────────────────────────────────────────────
const edadCalculada = computed(() => {
  if (!form.fecha_nacimiento) return null
  const [year, month, day] = form.fecha_nacimiento.split('-').map(Number)
  const nac = new Date(year, month - 1, day)
  const hoy = new Date()
  let edad = hoy.getFullYear() - nac.getFullYear()
  const cumple = new Date(hoy.getFullYear(), nac.getMonth(), nac.getDate())
  if (hoy < cumple) edad--
  return edad >= 0 && edad <= 120 ? edad : null
})

// ── Métricas del perfil ──────────────────────────────────────────────────────
const imc = computed(() => {
  if (!form.peso || !form.estatura) return '—'
  const h = form.estatura / 100
  return (form.peso / (h * h)).toFixed(1)
})

const imcLabel = computed(() => {
  const v = parseFloat(imc.value)
  if (isNaN(v)) return '—'
  if (v < 18.5) return 'Bajo peso'
  if (v < 25)   return 'Normal'
  if (v < 30)   return 'Sobrepeso'
  return 'Obesidad'
})

// TMB/TDEE usando la edad calculada en tiempo real
const tmbPreview = computed(() => {
  const { peso, estatura, sexo } = form
  const edad = edadCalculada.value
  if (!peso || !estatura || !edad || !sexo) return '—'
  const val = sexo === 'M'
    ? 10 * peso + 6.25 * estatura - 5 * edad + 5
    : 10 * peso + 6.25 * estatura - 5 * edad - 161
  return Math.round(val)
})
const tdeePreview = computed(() => {
  if (tmbPreview.value === '—') return '—'
  return Math.round(tmbPreview.value * parseFloat(form.actividad))
})

// La dieta activa manda; si no hay, se usa la estimación
const metaVista = computed(() => store.profile?.dieta?.kcal_objetivo || tdeePreview.value)

// ── Validación ───────────────────────────────────────────────────────────────
function v(field) {
  if (field === 'fecha_nacimiento') {
    if (!form.fecha_nacimiento) {
      errors.fecha_nacimiento = 'La fecha de nacimiento es requerida.'
    } else if (edadCalculada.value === null || edadCalculada.value < 1 || edadCalculada.value > 120) {
      errors.fecha_nacimiento = 'Fecha inválida (edad entre 1 y 120 años).'
    } else {
      errors.fecha_nacimiento = ''
    }
  }
  if (field === 'sexo')     errors.sexo     = !form.sexo ? 'Selecciona una opción.' : ''
  if (field === 'peso')     errors.peso     = (!form.peso || form.peso < 20 || form.peso > 300) ? 'Peso inválido (20–300 kg).' : ''
  if (field === 'estatura') errors.estatura = (!form.estatura || form.estatura < 50 || form.estatura > 250) ? 'Estatura inválida (50–250 cm).' : ''
}

function showToast(msg, type) {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

async function cargarDietas() {
  if (!store.authUser?.id) return
  loadingDietas.value = true
  const { data } = await supabase
    .from('dietas')
    .select('*')
    .eq('paciente_id', store.authUser.id)
    .order('created_at', { ascending: false })
  dietas.value = data || []
  loadingDietas.value = false
}

async function cargarEspecialista() {
  const espId = store.profile?.especialista_id
  if (!espId) { especialistaInfo.value = null; return }
  cargandoEspecialista.value = true
  try {
    const { data } = await supabase
      .from('profiles')
      .select('nombre, especialidad, telefono, cedula, institucion, descripcion')
      .eq('id', espId)
      .maybeSingle()
    especialistaInfo.value = data || null
  } catch {
    especialistaInfo.value = null
  } finally {
    cargandoEspecialista.value = false
  }
}

async function saveProfile() {
  ['fecha_nacimiento', 'sexo', 'peso', 'estatura'].forEach(f => v(f))
  if (Object.values(errors).some(e => e)) {
    showToast('Corrige los errores antes de guardar.', 'error')
    return
  }
  saving.value = true
  showToast('Guardando perfil...', 'loading')
  try {
    await store.saveProfile({ ...form })
    isDirty.value = false
    showToast('Perfil guardado', 'success')
  } catch (e) {
    showToast(e.message, 'error')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>.base { align-items: baseline; }</style>
