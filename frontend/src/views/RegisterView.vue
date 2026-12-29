<template>
  <div class="reg">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <header><router-link to="/login" aria-label="FoodLight, volver a iniciar sesión"><Logo /></router-link></header>
    <div class="caja">
      <div v-if="step < 4" class="col g16">
        <h1>Crear cuenta</h1>
        <ol class="pasos">
          <li v-for="(p, i) in ['Cuenta', 'Tipo de cuenta', 'Confirmar']" :key="p" :class="{ on: step >= i + 1 }" :aria-current="step === i + 1 ? 'step' : undefined">
            <span class="nu"><Icono v-if="step > i + 1" n="check" :s="16" /><template v-else>{{ i + 1 }}</template></span>{{ p }}
          </li>
        </ol>
      </div>

      <form v-if="step === 1" class="pn" novalidate @submit.prevent="nextStep1">
        <div class="field">
          <label for="name">Nombre completo</label>
          <input id="name" v-model="form.name" class="inp" :class="{ mal: errors.name }" autocomplete="name" @blur="validate('name')" />
          <span v-if="errors.name" class="hp errt">{{ errors.name }}</span>
        </div>
        <div class="field">
          <label for="reg-email">Correo electrónico</label>
          <input id="reg-email" v-model="form.email" type="email" class="inp" :class="{ mal: errors.email }" autocomplete="email" @blur="validate('email')" />
          <span v-if="errors.email" class="hp errt">{{ errors.email }}</span>
        </div>
        <div class="field">
          <label for="reg-pass">Contraseña</label>
          <input id="reg-pass" v-model="form.password" type="password" class="inp" :class="{ mal: errors.password }" autocomplete="new-password" @blur="validate('password')" />
          <template v-if="form.password">
            <div class="prog"><div :style="{ width: strengthPct + '%' }"></div></div>
            <span class="hp">Seguridad: {{ strengthLabel }}</span>
          </template>
          <span v-if="errors.password" class="hp errt">{{ errors.password }}</span>
          <span v-else-if="!form.password" class="hp">Mínimo 6 caracteres</span>
        </div>
        <button type="submit" class="bt pri w">Continuar</button>
      </form>

      <div v-if="step === 2" class="pn">
        <h2>¿Cómo vas a usar FoodLight?</h2>
        <div class="col g12" role="radiogroup" aria-label="Tipo de cuenta">
          <button v-for="r in ROLES" :key="r.t" type="button" role="radio" :aria-checked="form.especialista === r.v" class="chk rol" :class="{ on: form.especialista === r.v }" @click="selectRole(r.v)">
            <Icono :n="r.i" :s="26" /><span class="fx col"><b>{{ r.t }}</b><span class="s mut">{{ r.d }}</span></span><span class="box"><Icono v-if="form.especialista === r.v" n="check" :s="14" /></span>
          </button>
        </div>
        <span v-if="errors.role" class="hp errt">{{ errors.role }}</span>
        <div v-if="form.especialista === false" class="field">
          <label for="especialista-select">Tu especialista (opcional)</label>
          <select id="especialista-select" v-model="form.especialista_id" class="inp" :disabled="loadingEspecialistas">
            <option value="">{{ loadingEspecialistas ? 'Cargando especialistas...' : 'Sin especialista' }}</option>
            <option v-for="esp in especialistas" :key="esp.id" :value="esp.id">{{ esp.nombre || esp.email }}</option>
          </select>
        </div>
        <div class="row btw g12"><button type="button" class="bt sec" @click="step = 1">Atrás</button><button type="button" class="bt pri" @click="nextStep2">Continuar</button></div>
      </div>

      <div v-if="step === 3" class="pn">
        <h2>Revisa tus datos</h2>
        <dl class="col g12">
          <div class="row btw g16"><dt class="mut">Nombre</dt><dd><b>{{ form.name }}</b></dd></div>
          <div class="row btw g16"><dt class="mut">Correo</dt><dd><b>{{ form.email }}</b></dd></div>
          <div class="row btw g16"><dt class="mut">Tipo de cuenta</dt><dd><b>{{ form.especialista ? 'Especialista' : 'Paciente' }}</b></dd></div>
          <div v-if="!form.especialista && form.especialista_id" class="row btw g16"><dt class="mut">Especialista</dt><dd><b>{{ especialistaNombre }}</b></dd></div>
        </dl>
        <div class="row btw g12"><button type="button" class="bt sec" @click="step = 2">Atrás</button><button type="button" class="bt pri" :disabled="loading" @click="handleRegister"><Icono v-if="loading" n="loader-circle" class="girar" />{{ loading ? 'Creando cuenta...' : 'Crear cuenta' }}</button></div>
      </div>

      <div v-if="step === 4" class="pn vacio">
        <Icono n="mail" :s="40" />
        <h1>Revisa tu correo</h1>
        <p>Enviamos un enlace de confirmación a <b>{{ form.email }}</b>. Ábrelo y después inicia sesión.</p>
        <router-link to="/login" class="bt pri">Ir a iniciar sesión</router-link>
      </div>

      <p v-if="step < 4">¿Ya tienes cuenta? <router-link to="/login" class="liga">Inicia sesión</router-link></p>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { supabase } from '@/services/supabase'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Logo from '@/components/Logo.vue'

const ROLES = [
  { v: false, t: 'Paciente', d: 'Quiero saber qué puedo comer y llevar mi diario', i: 'user' },
  { v: true, t: 'Especialista', d: 'Soy nutriólogo o médico y sigo a mis pacientes', i: 'stethoscope' },
]

const store   = useUserStore()
const step    = ref(1)
const loading = ref(false)
const toast   = reactive({ show: false, message: '', type: 'success' })

const form = reactive({
  name: '',
  email: '',
  password: '',
  especialista: null,     // null = sin elegir, true/false = elegido
  especialista_id: '',    // uuid del especialista si es paciente
})

const errors = reactive({ name: '', email: '', password: '', role: '' })

// ── Lista de especialistas disponibles ──────────────────────────────────────
const especialistas = ref([])
const loadingEspecialistas = ref(false)

async function cargarEspecialistas() {
  loadingEspecialistas.value = true
  try {
    // Traemos profiles donde especialista = true con su email desde auth (via función o vista)
    // Como no tenemos acceso directo a auth.users desde el cliente, usamos una consulta
    // que une profiles con la función RPC o simplemente filtra profiles con especialista=true
    const { data, error } = await supabase
      .from('profiles')
      .select('id, nombre')
      .eq('especialista', true)
      .order('nombre')

    if (!error && data) {
      especialistas.value = data
    }
  } catch (e) {
    console.error('Error cargando especialistas:', e)
  } finally {
    loadingEspecialistas.value = false
  }
}

const especialistaNombre = computed(() => {
  if (!form.especialista_id) return '—'
  const esp = especialistas.value.find(e => e.id === form.especialista_id)
  return esp?.nombre || esp?.email || form.especialista_id
})

// ── Fortaleza contraseña ─────────────────────────────────────────────────────
const strengthPct = computed(() => {
  const p = form.password; let s = 0
  if (p.length >= 6)  s += 25
  if (p.length >= 10) s += 25
  if (/[A-Z]/.test(p)) s += 25
  if (/[0-9!@#$%^&*]/.test(p)) s += 25
  return s
})
const strengthLabel = computed(() => {
  if (strengthPct.value < 26) return 'Muy débil'
  if (strengthPct.value < 51) return 'Débil'
  if (strengthPct.value < 76) return 'Buena'
  return 'Excelente'
})

// ── Validaciones ─────────────────────────────────────────────────────────────
function validate(field) {
  if (field === 'name')    errors.name = form.name.trim() ? '' : 'El nombre es requerido.'
  if (field === 'email') {
    if (!form.email)                        errors.email = 'El correo es requerido.'
    else if (!/\S+@\S+\.\S+/.test(form.email)) errors.email = 'Correo no válido.'
    else                                    errors.email = ''
  }
  if (field === 'password') {
    if (!form.password)                errors.password = 'La contraseña es requerida.'
    else if (form.password.length < 6) errors.password = 'Mínimo 6 caracteres.'
    else                               errors.password = ''
  }
}

function nextStep1() {
  validate('name'); validate('email'); validate('password')
  if (!errors.name && !errors.email && !errors.password) {
    step.value = 2
    // Cargar especialistas al entrar al step 2
    if (!especialistas.value.length) cargarEspecialistas()
  }
}

function selectRole(esEspecialista) {
  form.especialista = esEspecialista
  errors.role = ''
  if (esEspecialista) form.especialista_id = ''
}

function nextStep2() {
  if (form.especialista === null) {
    errors.role = 'Selecciona un rol para continuar.'
    return
  }
  errors.role = ''
  step.value = 3
}

// ── Registro ──────────────────────────────────────────────────────────────────
function showToast(msg, type) {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

async function handleRegister() {
  loading.value = true
  showToast('Creando tu cuenta...', 'loading')
  try {
    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: { data: { name: form.name } }
    })
    if (error) throw new Error(error.message)

    const userId = data?.user?.id

    // Sin userId = necesita confirmar email
    if (!userId) { step.value = 4; return }

    // ── Esperar a que la sesión esté activa ──
    // signUp en Supabase a veces necesita un tick antes de
    // que auth.uid() esté disponible para las policies RLS
    await new Promise(r => setTimeout(r, 400))

    const profilePayload = {
      id:              userId,
      nombre:          form.name,
      especialista:    form.especialista === true,
      especialista_id: form.especialista === false && form.especialista_id
                         ? form.especialista_id
                         : null,
      updated_at: new Date().toISOString(),
    }

    const { error: pErr } = await supabase
      .from('profiles')
      .upsert(profilePayload)

    if (pErr) {
      // Si falla el upsert de profile, igual continuamos
      // porque el usuario ya fue creado en auth
      console.warn('Profile upsert warning:', pErr.message)
    }

    showToast('Cuenta creada correctamente', 'success')
    await new Promise(r => setTimeout(r, 500))

    await store.login(form.email, form.password)
    window.location.href = store.isEspecialista ? '/dashboard' : '/perfil'

  } catch (e) {
    showToast(translateError(e.message), 'error')
    step.value = 1
  } finally {
    loading.value = false
  }
}

function translateError(msg) {
  if (msg.includes('already registered'))  return 'Este correo ya está registrado. Inicia sesión.'
  if (msg.includes('Password should be'))  return 'La contraseña debe tener al menos 6 caracteres.'
  if (msg.includes('Unable to validate'))  return 'Correo no válido.'
  if (msg.includes('Too many requests'))   return 'Demasiados intentos. Espera un momento.'
  return msg
}

onMounted(() => {
  // Pre-cargar especialistas si ya estamos en step 2 (recarga de página)
  if (step.value === 2) cargarEspecialistas()
})
</script>

<style scoped>
header { background: var(--side); padding: 16px 40px; } header a { display: inline-flex; }
.caja { width: 100%; max-width: 688px; margin: 0 auto; padding: 40px 24px 48px; display: flex; flex-direction: column; gap: 24px; }
.pasos { display: flex; gap: 12px; } .pasos li { flex: 1; display: flex; align-items: center; gap: 8px; border-top: 3px solid var(--ln); padding-top: 10px; color: var(--mu); font-size: 15px; line-height: 20px; }
.pasos .on { border-color: var(--brand); color: var(--ink); font-weight: 600; }
.nu { width: 24px; height: 24px; flex: none; border-radius: 50%; background: var(--brand-t); color: var(--brand); display: flex; align-items: center; justify-content: center; font-size: 14px; } .on .nu { background: var(--brand); color: var(--on); }
.rol { min-height: 72px; text-align: left; } dd { text-align: right; overflow-wrap: anywhere; }
@media (max-width: 899px) { header { padding: 14px 16px; } .caja { padding: 24px 16px 32px; } .pasos li { flex-direction: column; align-items: flex-start; } }
</style>
