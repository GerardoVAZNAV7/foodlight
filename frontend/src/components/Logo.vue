<template>
  <span class="row g12 logo">
    <svg class="ic" :width="s" :height="s" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M11.8 1h8.4L26 6.8v4.4H6V6.8z" fill="var(--logo-r)" /><path d="M6 12.8h20v6.4H6z" fill="var(--logo-a)" /><path d="M6 20.8h20a10 10 0 0 1-20 0z" fill="var(--logo-v)" />
    </svg>
    <span class="wm">FoodLight</span>
  </span>
</template>
<script setup>
defineProps({ s: { type: Number, default: 30 } })
</script>
<style scoped>
.wm { font-size: 21px; line-height: 28px; font-weight: 700; color: #fff; }
</style>
