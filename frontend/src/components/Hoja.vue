<!-- Ventana centrada en PC; en móvil sube desde abajo -->
<template>
  <Teleport to="body">
    <transition name="hoja">
      <div v-if="abierta" class="velo" @mousedown.self="$emit('cerrar')">
        <div ref="caja" class="hoja" :class="{ chica }" role="dialog" aria-modal="true" :aria-label="titulo" tabindex="-1">
          <div class="row btw g12">
            <h2>{{ titulo }}</h2>
            <button type="button" class="ib" aria-label="Cerrar" @click="$emit('cerrar')"><Icono n="x" :s="22" /></button>
          </div>
          <slot />
        </div>
      </div>
    </transition>
  </Teleport>
</template>
<script>
const abiertas = []   // Escape solo cierra la de encima
</script>
<script setup>
import { nextTick, onUnmounted, ref, watch } from 'vue'
import Icono from './Icono.vue'
const props = defineProps({ abierta: Boolean, titulo: String, chica: Boolean })
const emit = defineEmits(['cerrar'])
const caja = ref(null)
let antes = null

function alTeclear(e) {
  if (e.key === 'Escape' && abiertas.at(-1) === alTeclear) emit('cerrar')
}
function soltar() {
  document.removeEventListener('keydown', alTeclear)
  const i = abiertas.indexOf(alTeclear)
  if (i >= 0) abiertas.splice(i, 1)
  document.body.style.overflow = abiertas.length ? 'hidden' : ''
}
watch(() => props.abierta, async si => {
  if (si) {
    abiertas.push(alTeclear)
    // En el siguiente turno: la misma tecla que abrió esta no debe cerrarla
    setTimeout(() => { if (abiertas.includes(alTeclear)) document.addEventListener('keydown', alTeclear) })
    document.body.style.overflow = 'hidden'
    antes = document.activeElement
    await nextTick()
    if (!caja.value?.contains(document.activeElement)) caja.value?.focus()
  } else { soltar(); antes?.focus?.() }
}, { immediate: true })
onUnmounted(soltar)
</script>
<style scoped>
.velo { position: fixed; inset: 0; z-index: 500; background: rgba(18, 22, 43, .55); display: flex; padding: 24px; }
.hoja { margin: auto; width: 640px; max-width: 100%; max-height: 100%; overflow: auto; background: var(--sf); border-radius: 16px; padding: 32px; display: flex; flex-direction: column; gap: 20px; outline: none; }
.hoja.chica { width: 460px; }
.hoja-enter-active, .hoja-leave-active { transition: opacity .2s; } .hoja-enter-from, .hoja-leave-to { opacity: 0; }
@media (max-width: 899px) {
  .velo { padding: 24px 0 0; }
  .hoja, .hoja.chica { margin: auto 0 0; width: 100%; border-radius: 20px 20px 0 0; padding: 20px 16px calc(24px + env(safe-area-inset-bottom)); }
  .hoja { transition: transform .25s; } .hoja-enter-from .hoja, .hoja-leave-to .hoja { transform: translateY(40px); }
}
</style>
