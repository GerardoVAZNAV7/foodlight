<template>
  <div class="con-ic">
    <Icono n="search" :s="18" />
    <input ref="caja" type="search" class="inp" :placeholder="texto" :aria-label="texto" :value="modelValue" @input="$emit('update:modelValue', $event.target.value)" />
  </div>
</template>
<script setup>
import { ref } from 'vue'
import Icono from './Icono.vue'
defineProps({ modelValue: String, texto: String })
defineEmits(['update:modelValue'])
const caja = ref(null)
defineExpose({ focus: () => caja.value?.focus() })
</script>
