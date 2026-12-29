import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { api } from '@/services/api'
import { edad } from '@/utils/fecha'

export const useUserStore = defineStore('user', () => {
  const authUser   = ref(null)
  const profile    = ref(null)
  const isLoggedIn = computed(() => !!authUser.value)

  // true: especialista; false: paciente
  const isEspecialista = computed(() => profile.value?.especialista === true)

  // Datos mínimos para calcular las calorías diarias
  const hasProfile = computed(() =>
    !!profile.value?.fecha_nacimiento &&
    !!profile.value?.sexo &&
    !!profile.value?.peso &&
    !!profile.value?.estatura
  )

  const _initialized = ref(false)

  async function init() {
    try {
      const sesion = await api.get('auth/get-session')
      if (sesion?.user) await entrar(sesion.user)
    } catch (e) {
      console.error('No se pudo recuperar la sesión:', e.message)
    }
    _initialized.value = true
  }

  async function entrar({ id, email, name }) {
    await loadProfile()
    authUser.value = { id, email, name }
  }

  /** Crea la cuenta. Para entrar hay que abrir antes el enlace que llega por correo. */
  function register({ name, email, password, especialista, especialista_id }) {
    return api.post('auth/sign-up/email', {
      name, email, password, especialista, especialista_id: especialista_id || null, callbackURL: `${window.location.origin}/perfil`,
    })
  }

  async function login(email, password) {
    const { user } = await api.post('auth/sign-in/email', { email, password, callbackURL: `${window.location.origin}/perfil` })
    await entrar(user)
  }

  async function logout() {
    await api.post('auth/sign-out')
    authUser.value = null
    profile.value  = null
  }

  async function loadProfile() {
    const { perfil: p, especialista } = await api.get('perfil')
    profile.value = {
      nombre:           p?.nombre || '',
      fecha_nacimiento: p?.fecha_nacimiento || '',
      edad:             edad(p?.fecha_nacimiento),
      sexo:             p?.sexo || '',
      peso:             p?.peso_kg || null,
      estatura:         p?.talla_cm || null,
      actividad:        String(p?.actividad || '1.375'),
      especialista:     p?.especialista === true,
      especialista_id:  p?.especialista_id || null,
      especialistaInfo: especialista,
      condiciones:      p?.condiciones || {},
      dieta:            p?.dieta || null,
      _raw: p,
    }
  }

  async function saveProfile(data) {
    await api.put('perfil', {
      sexo:             data.sexo,
      peso_kg:          data.peso,
      talla_cm:         data.estatura,
      actividad:        parseFloat(data.actividad) || 1.375,
      fecha_nacimiento: data.fecha_nacimiento,
      condiciones:      { ...data.condiciones },
    })
    await loadProfile()
  }

  return { authUser, isLoggedIn, isEspecialista, profile, hasProfile, init, register, login, logout, saveProfile, _initialized }
})
