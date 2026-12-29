<!-- Un alimento o receta anotado en el diario -->
<template>
  <div class="li">
    <Forma :color="e.color_semaforo || 'verde'" />
    <span class="fx col"><b>{{ e.origen === 'receta' ? e.receta_nombre : e.alimento_nombre }}</b><span class="s mut"><slot /></span></span>
    <span class="kcal">{{ num(e.origen === 'receta' ? e.receta_kcal : e.alimento_kcal) }} kcal</span>
    <slot name="accion" />
  </div>
</template>
<script setup>
import Forma from './Forma.vue'
import { num } from '@/utils/etiquetas'
defineProps({ e: { type: Object, required: true } })
</script>
<style scoped>.kcal { white-space: nowrap; }</style>
