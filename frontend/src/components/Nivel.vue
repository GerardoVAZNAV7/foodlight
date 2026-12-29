<template>
  <span class="tag" :class="'t-' + (NIVELES[color] ? color : 'verde')"><Forma :color="color" :s="18" />{{ NIVELES[color] || NIVELES.verde }}</span>
</template>
<script setup>
import Forma from './Forma.vue'
import { NIVELES } from '@/utils/etiquetas'
defineProps({ color: String })
</script>
