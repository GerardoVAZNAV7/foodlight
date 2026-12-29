<template>
  <div class="pn vacio" :role="cargando ? 'status' : undefined">
    <Icono :n="cargando ? 'loader-circle' : icono" :s="40" :class="{ girar: cargando }" />
    <h3 v-if="titulo">{{ titulo }}</h3>
    <p class="mut"><slot /></p>
    <slot name="accion" />
  </div>
</template>
<script setup>
import Icono from './Icono.vue'
defineProps({ icono: { type: String, default: 'info' }, titulo: String, cargando: Boolean })
</script>
