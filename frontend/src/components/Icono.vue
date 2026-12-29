<template>
  <svg class="ic" :width="s" :height="s" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-html="ICONOS[n]"></svg>
</template>
<script setup>
import { ICONOS } from '@/utils/iconos'
defineProps({ n: { type: String, required: true }, s: { type: Number, default: 20 } })
</script>
<style>
.ic { flex: none; display: block; }
</style>
