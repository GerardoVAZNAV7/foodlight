<template>
  <div class="ent">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <section class="izq">
      <Logo :s="36" />
      <div class="col g24 msj">
        <h1>Sabe qué puedes comer, según tu salud</h1>
        <ul class="col g16 solo-pc">
          <li v-for="(texto, color) in NIVELES" :key="color" class="row g12"><Forma :color="color" :s="30" />{{ texto }}</li>
        </ul>
      </div>
    </section>
    <section class="der">
      <form class="col g20 caja" novalidate @submit.prevent="handleLogin">
        <h2>Iniciar sesión</h2>
        <div class="field">
          <label for="email">Correo electrónico</label>
          <input id="email" v-model="form.email" type="email" class="inp" :class="{ mal: errors.email }" autocomplete="email" @blur="validateField('email')" />
          <span v-if="errors.email" class="hp errt">{{ errors.email }}</span>
        </div>
        <div class="field">
          <label for="password">Contraseña</label>
          <div class="con-ic">
            <input id="password" v-model="form.password" :type="showPass ? 'text' : 'password'" class="inp clave" :class="{ mal: errors.password }" autocomplete="current-password" @blur="validateField('password')" />
            <button type="button" class="ib" :aria-label="showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'" @click="showPass = !showPass"><Icono :n="showPass ? 'eye-off' : 'eye'" /></button>
          </div>
          <span v-if="errors.password" class="hp errt">{{ errors.password }}</span>
        </div>
        <button type="submit" class="bt pri w" :disabled="loading"><Icono v-if="loading" n="loader-circle" class="girar" />{{ loading ? 'Entrando...' : 'Entrar' }}</button>
        <p>¿No tienes cuenta? <router-link to="/register" class="liga">Regístrate</router-link></p>
      </form>
    </section>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/userStore'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Logo from '@/components/Logo.vue'
import Forma from '@/components/Forma.vue'
import { NIVELES } from '@/utils/etiquetas'

const router  = useRouter()
const store   = useUserStore()

const form    = reactive({ email: '', password: '' })
const errors  = reactive({ email: '', password: '' })
const loading = ref(false)
const showPass = ref(false)
const toast   = reactive({ show: false, message: '', type: 'success' })

function showToast(message, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = message; toast.type = type; toast.show = true }, 50)
}

function validateField(field) {
  if (field === 'email') {
    if (!form.email)                            errors.email = 'El correo es requerido.'
    else if (!/\S+@\S+\.\S+/.test(form.email)) errors.email = 'Correo no válido.'
    else                                        errors.email = ''
  }
  if (field === 'password') {
    errors.password = form.password ? '' : 'La contraseña es requerida.'
  }
}

async function handleLogin() {
  validateField('email')
  validateField('password')
  if (errors.email || errors.password) return

  loading.value = true
  showToast('Verificando credenciales...', 'loading')

  try {
    await store.login(form.email, form.password)
    showToast('Sesión iniciada', 'success')
    await new Promise(r => setTimeout(r, 500))

    // ── Redirección por rol ──────────────────────────────────────
    if (store.isEspecialista) {
      router.push('/dashboard')
    } else {
      router.push(store.hasProfile ? '/semaforo' : '/perfil')
    }

  } catch (e) {
    const msg = translateError(e.message)
    showToast(msg, 'error')
  } finally {
    loading.value = false
  }
}

function translateError(msg) {
  if (msg.includes('Invalid login credentials')) return 'Correo o contraseña incorrectos.'
  if (msg.includes('Email not confirmed'))        return 'Confirma tu correo antes de entrar.'
  if (msg.includes('Too many requests'))          return 'Demasiados intentos. Espera un momento.'
  return msg
}
</script>

<style scoped>
.ent { min-height: 100dvh; display: grid; grid-template-columns: 1fr 1fr; background: var(--sf); }
.izq { background: var(--side); color: #fff; padding: 48px 64px; display: flex; flex-direction: column; }
.msj { margin: auto 0; max-width: 520px; font-size: 18px; } .msj h1 { font-size: 44px; line-height: 52px; }
.der { display: flex; align-items: center; justify-content: center; padding: 32px 24px; }
.caja { width: 100%; max-width: 420px; } .clave { padding-left: 14px !important; padding-right: 48px; }
@media (max-width: 899px) {
  .ent { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
  .izq { padding: 28px 20px 32px; gap: 24px; } .msj h1 { font-size: 28px; line-height: 34px; }
  .der { align-items: flex-start; padding: 28px 16px; }
}
</style>
