<template>
  <span class="cond"><Icono :n="iconoPadecimiento(clave, icono)" :s="16" />{{ nombre || PADECIMIENTOS[clave]?.nombre || clave }}</span>
</template>
<script setup>
import Icono from './Icono.vue'
import { PADECIMIENTOS, iconoPadecimiento } from '@/utils/etiquetas'
defineProps({ clave: String, nombre: String, icono: String })
</script>
