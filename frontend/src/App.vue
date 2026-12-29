<template>
  <div class="app" :class="{ dentro: store.isLoggedIn && !route.meta.public }">
    <Menu v-if="store.isLoggedIn && !route.meta.public" />
    <main>
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in"><component :is="Component" /></transition>
      </router-view>
    </main>
    <transition name="fade"><div v-if="atajo" class="atajo" role="status">{{ atajo }}</div></transition>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/userStore'
import { MENU_ESPECIALISTA, MENU_PACIENTE } from '@/utils/menu'
import Menu from '@/components/Menu.vue'
import '@/composables/useTema'

const store = useUserStore()
const route = useRoute()
const router = useRouter()

const atajo = ref('')
let reloj = null
function avisar(texto) {
  atajo.value = texto
  clearTimeout(reloj)
  reloj = setTimeout(() => { atajo.value = '' }, 1400)
}

// Atajos: Alt + la letra de cada sección; Alt + B abre el buscador del semáforo
async function onKeydown(e) {
  if (!e.altKey || e.ctrlKey || e.metaKey || !store.isLoggedIn) return
  const letra = e.code.replace('Key', '')
  if (letra === 'B' && !store.isEspecialista) {
    e.preventDefault()
    if (route.path !== '/semaforo') await router.push('/semaforo')
    setTimeout(() => { const el = document.getElementById('semaforo-search'); el?.focus(); el?.select() }, 250)
    return avisar('Buscador')
  }
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return
  const i = (store.isEspecialista ? MENU_ESPECIALISTA : MENU_PACIENTE).find(i => i.tecla === letra)
  if (!i) return
  e.preventDefault()
  if (route.path === i.ruta) return
  router.push(i.ruta)
  avisar(i.texto)
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => { window.removeEventListener('keydown', onKeydown); clearTimeout(reloj) })
</script>

<style scoped>
.app { min-height: 100dvh; }
main { min-width: 0; flex: 1; }
@media (min-width: 900px) { .dentro { display: flex; align-items: stretch; } }
@media (max-width: 899px) { .dentro main { padding-bottom: calc(76px + env(safe-area-inset-bottom)); } }
.atajo { position: fixed; bottom: 96px; left: 50%; transform: translateX(-50%); z-index: 8000; background: #1B2140; color: #fff; font-weight: 600; padding: 8px 18px; border-radius: 8px; pointer-events: none; }
</style>
<style>
.fade-enter-active, .fade-leave-active { transition: opacity .15s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
