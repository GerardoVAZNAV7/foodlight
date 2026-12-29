<template>
  <label class="chk" :class="{ on: modelValue }">
    <input type="checkbox" class="sr-only" :checked="modelValue" @change="$emit('update:modelValue', $event.target.checked)" />
    <Icono v-if="icono" :n="icono" />
    <span class="fx"><slot /></span>
    <span class="box"><Icono v-if="modelValue" n="check" :s="14" /></span>
  </label>
</template>
<script setup>
import Icono from './Icono.vue'
defineProps({ modelValue: Boolean, icono: String })
defineEmits(['update:modelValue'])
</script>
