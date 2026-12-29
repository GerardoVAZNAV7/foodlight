<template>
  <div class="seg" role="group" :aria-label="nombre">
    <button v-for="o in opciones" :key="o.key" type="button" :class="{ on: modelValue === o.key }" :aria-pressed="modelValue === o.key" @click="$emit('update:modelValue', o.key)">{{ o.label }}</button>
  </div>
</template>
<script setup>
defineProps({ modelValue: String, opciones: Array, nombre: String })
defineEmits(['update:modelValue'])
</script>
