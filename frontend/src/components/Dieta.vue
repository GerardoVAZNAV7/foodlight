<!-- Resumen de una dieta: la ven el paciente y el especialista -->
<template>
  <div class="col g12">
    <div class="row btw g12 top">
      <div class="col g4 fx"><h3>{{ d.nombre }}</h3><slot name="sub" /></div>
      <span class="pill" :class="{ off: !d.activa }">{{ d.activa ? 'Activa' : 'En pausa' }}</span>
    </div>
    <p v-if="d.descripcion">{{ d.descripcion }}</p>
    <div class="datos">
      <Dato titulo="Energía">{{ num(d.kcal_objetivo) }} <small>kcal</small></Dato>
      <Dato titulo="Duración">{{ num(d.duracion_dias) }} <small>días</small></Dato>
      <Dato v-if="d.prot_g" titulo="Proteína">{{ num(d.prot_g) }} <small>g</small></Dato>
      <Dato v-if="d.carbs_g" titulo="Carbohidratos">{{ num(d.carbs_g) }} <small>g</small></Dato>
      <Dato v-if="d.grasas_g" titulo="Grasas">{{ num(d.grasas_g) }} <small>g</small></Dato>
      <Dato v-if="d.fibra_g" titulo="Fibra">{{ num(d.fibra_g) }} <small>g</small></Dato>
    </div>
    <p v-if="d.notas" class="mut nota">{{ d.notas }}</p>
  </div>
</template>
<script setup>
import Dato from './Dato.vue'
import { num } from '@/utils/etiquetas'
defineProps({ d: { type: Object, required: true } })
</script>
<style scoped>small { font-size: 14px; font-weight: 400; color: var(--mu); } .nota { white-space: pre-line; }</style>
