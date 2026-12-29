<!-- Sin token: pide el correo. Con el token del enlace: guarda la contraseña nueva. -->
<template>
  <div class="pag">
    <form class="pn col g20 caja" novalidate @submit.prevent="enviar">
      <Logo :s="32" />
      <template v-if="enviado">
        <h1>Revisa tu correo</h1>
        <p>Si <b>{{ email }}</b> tiene una cuenta, te llegará un enlace para crear tu contraseña. Funciona durante una hora.</p>
      </template>
      <template v-else-if="guardada">
        <h1>Contraseña guardada</h1>
        <p>Ya puedes entrar con tu nueva contraseña.</p>
      </template>
      <template v-else>
        <h1>{{ token ? 'Crea tu nueva contraseña' : '¿Olvidaste tu contraseña?' }}</h1>
        <div v-if="token" class="field">
          <label for="nueva">Nueva contraseña</label>
          <input id="nueva" v-model="clave" type="password" class="inp" :class="{ mal: error }" autocomplete="new-password" />
          <span v-if="!error" class="hp">Mínimo 8 caracteres</span>
        </div>
        <div v-else class="field">
          <label for="correo">Correo electrónico</label>
          <input id="correo" v-model="email" type="email" class="inp" :class="{ mal: error }" autocomplete="email" />
          <span v-if="!error" class="hp">Te enviaremos un enlace para crear una nueva.</span>
        </div>
        <span v-if="error" class="hp errt" role="alert">{{ error }}</span>
        <button type="submit" class="bt pri w" :disabled="ocupado"><Icono v-if="ocupado" n="loader-circle" class="girar" />{{ token ? 'Guardar contraseña' : 'Enviar enlace' }}</button>
        <button v-if="token && error" type="button" class="bt sec w" @click="token = ''; error = ''">Pedir otro enlace</button>
      </template>
      <router-link to="/login" class="liga">Ir a iniciar sesión</router-link>
    </form>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '@/services/api'
import Icono from '@/components/Icono.vue'
import Logo from '@/components/Logo.vue'

const token = ref(useRoute().query.token || '')
const email = ref('')
const clave = ref('')
const error = ref('')
const ocupado = ref(false)
const enviado = ref(false)
const guardada = ref(false)

async function enviar() {
  error.value = token.value
    ? (clave.value.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.' : '')
    : (/\S+@\S+\.\S+/.test(email.value) ? '' : 'Escribe un correo válido.')
  if (error.value) return
  ocupado.value = true
  try {
    if (token.value) {
      await api.post('auth/reset-password', { token: token.value, newPassword: clave.value })
      guardada.value = true
    } else {
      await api.post('auth/request-password-reset', { email: email.value })
      enviado.value = true
    }
  } catch (e) {
    error.value = e.message
  } finally {
    ocupado.value = false
  }
}
</script>

<style scoped>
.pag { min-height: 100dvh; display: grid; place-items: center; padding: 24px 16px; }
.caja { width: 100%; max-width: 460px; }
</style>
