<template>
  <Hoja :abierta="abierta" :titulo="titulo" chica @cerrar="$emit('cerrar')">
    <p><slot /></p>
    <div class="row g12 end">
      <button type="button" class="bt sec" @click="$emit('cerrar')">Cancelar</button>
      <button type="button" class="bt del" :disabled="ocupado" @click="$emit('aceptar')">
        <Icono v-if="ocupado" n="loader-circle" :s="18" class="girar" />{{ aceptar }}
      </button>
    </div>
  </Hoja>
</template>
<script setup>
import Hoja from './Hoja.vue'
import Icono from './Icono.vue'
defineProps({ abierta: Boolean, titulo: String, aceptar: { type: String, default: 'Eliminar' }, ocupado: Boolean })
defineEmits(['cerrar', 'aceptar'])
</script>
