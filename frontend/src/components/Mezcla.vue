<!-- Cuántos alimentos verdes, amarillos y rojos hay: conteo y barra -->
<template>
  <span v-if="conteo" class="row g12 cnt">
    <span v-for="k in COLORES" :key="k" class="row g4"><Forma :color="k" :s="16" /><b>{{ valor[k] || 0 }}</b></span>
  </span>
  <span v-if="barra" class="mix" :style="{ height: alto + 'px' }">
    <span v-for="k in COLORES.filter(k => valor[k])" :key="k" :style="{ flex: valor[k], background: `var(--${k[0]})` }"></span>
  </span>
</template>
<script setup>
import Forma from './Forma.vue'
const COLORES = ['verde', 'amarillo', 'rojo']
defineProps({ valor: { type: Object, required: true }, alto: { type: Number, default: 8 }, conteo: { type: Boolean, default: true }, barra: { type: Boolean, default: true } })
</script>
<style scoped>
.cnt { font-size: 15px; line-height: 20px; }
.mix { display: flex; gap: 3px; width: 100%; } .mix span { border-radius: 3px; }
</style>
