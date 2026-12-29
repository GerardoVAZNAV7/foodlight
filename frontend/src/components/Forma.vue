<!-- Color del semáforo con su propia forma, para que se distinga sin depender del color -->
<template>
  <svg class="ic" :width="s" :height="s" viewBox="0 0 24 24" role="img" :aria-label="NIVELES[color] || NIVELES.verde">
    <circle cx="12" cy="12" r="11" :fill="{ amarillo: 'var(--a)', rojo: 'var(--r)' }[color] || 'var(--v)'" />
    <path :d="{ amarillo: 'M12 6.4v6.6M12 17.2v.1', rojo: 'M7.4 12h9.2' }[color] || 'M7.4 12.3l3 3 6.2-6.4'"
      fill="none" stroke="#10231D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>
<script setup>
import { NIVELES } from '@/utils/etiquetas'
defineProps({ color: String, s: { type: Number, default: 22 } })
</script>
