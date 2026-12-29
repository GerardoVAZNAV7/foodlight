<template>
  <Teleport to="body">
    <transition name="toast">
      <div v-if="visible" class="toast" :class="type" :role="type === 'error' ? 'alert' : 'status'">
        <Icono :n="icons[type]" :class="{ girar: type === 'loading' }" /><span>{{ message }}</span>
      </div>
    </transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, onUnmounted } from 'vue'
import Icono from './Icono.vue'
const props = defineProps({ message: String, type: { type: String, default: 'success' }, show: Boolean })
const icons = { success: 'circle-check', error: 'circle-x', info: 'info', warning: 'triangle-alert', loading: 'loader-circle' }
const visible = ref(false)
let timer = null
watch(() => props.show, (v) => {
  clearTimeout(timer)
  visible.value = v
  if (v && props.type !== 'loading') timer = setTimeout(() => { visible.value = false }, 3500)
}, { immediate: true })
onUnmounted(() => clearTimeout(timer))
</script>

<style scoped>
.toast { position: fixed; top: 76px; left: 50%; transform: translateX(-50%); z-index: 9999; display: flex; align-items: center; gap: 10px; padding: 12px 18px; border-radius: 10px; font-weight: 600; box-shadow: 0 8px 28px rgba(18, 22, 43, .28); width: max-content; max-width: min(460px, calc(100vw - 32px)); background: #1B2140; color: #fff; }
.success { background: #1E5C37; } .error { background: #97231A; } .warning { background: #FDF1D3; color: #6B4700; }
.toast-enter-active, .toast-leave-active { transition: opacity .2s, transform .2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateX(-50%) translateY(-10px); }
</style>
