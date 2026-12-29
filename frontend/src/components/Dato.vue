<template>
  <div class="col g4"><span class="s mut">{{ titulo }}</span><span class="nm"><slot /></span><span v-if="nota" class="s mut">{{ nota }}</span></div>
</template>
<script setup>
defineProps({ titulo: String, nota: String })
</script>
