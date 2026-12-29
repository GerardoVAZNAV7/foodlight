<template>
  <div class="pag">
    <h1>Más</h1>
    <div class="pn np">
      <router-link v-for="i in opciones" :key="i.ruta" :to="i.ruta" class="li"><Icono :n="i.icono" :s="22" class="bc" /><b class="fx">{{ i.texto }}</b><Icono n="chevron-right" /></router-link>
      <button type="button" class="li dan" @click="salir"><Icono n="log-out" :s="22" /><b class="fx">Cerrar sesión</b></button>
    </div>
  </div>
</template>
<script setup>
import Icono from '@/components/Icono.vue'
import { useSalir } from '@/composables/useSalir'
import { MENU_ESPECIALISTA } from '@/utils/menu'
const opciones = MENU_ESPECIALISTA.filter(i => !i.movil)
const salir = useSalir()
</script>
