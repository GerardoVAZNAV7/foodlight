<template>
  <aside class="lado solo-pc">
    <router-link :to="inicio" class="marca" aria-label="FoodLight, inicio"><Logo /></router-link>
    <nav class="col g4" aria-label="Principal">
      <template v-for="(i, n) in menu.filter(i => !i.oculto)" :key="i.ruta">
        <span v-if="i.grupo && !menu[n - 1]?.grupo" class="grupo">{{ i.grupo }}</span>
        <router-link :to="i.ruta" class="it" :class="{ on: activo(i) }" :title="`Alt + ${i.tecla}`"><Icono :n="i.icono" :s="22" />{{ i.texto }}</router-link>
      </template>
    </nav>
    <div class="pie col g4">
      <button type="button" class="it" @click="cambiarTema"><Icono :n="oscuro ? 'sun' : 'moon'" :s="22" />{{ oscuro ? 'Modo claro' : 'Modo oscuro' }}</button>
      <div class="row g8 yo">
        <router-link :to="perfil" class="row g12 fx" title="Mi perfil">
          <span class="av inv">{{ iniciales(nombre) }}</span>
          <span class="fx"><b class="corta nom">{{ nombre }}</b><span class="corta s correo">{{ store.authUser?.email }}</span></span>
        </router-link>
        <button type="button" class="ib claro" aria-label="Cerrar sesión" title="Cerrar sesión" @click="salir"><Icono n="log-out" /></button>
      </div>
    </div>
  </aside>

  <header class="arriba solo-mv">
    <router-link :to="inicio" aria-label="FoodLight, inicio"><Logo :s="26" /></router-link>
    <span class="row g4">
      <button type="button" class="ib claro" :aria-label="oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'" @click="cambiarTema"><Icono :n="oscuro ? 'sun' : 'moon'" /></button>
      <button v-if="!store.isEspecialista" type="button" class="ib claro" aria-label="Cerrar sesión" @click="salir"><Icono n="log-out" /></button>
    </span>
  </header>

  <nav class="abajo solo-mv" aria-label="Principal">
    <router-link v-for="i in abajo" :key="i.ruta" :to="i.ruta" :class="{ on: activo(i) }"><span><Icono :n="i.icono" :s="22" /></span>{{ i.texto }}</router-link>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from '@/stores/userStore'
import { useTema } from '@/composables/useTema'
import { useSalir } from '@/composables/useSalir'
import { MENU_ESPECIALISTA, MENU_PACIENTE, MAS } from '@/utils/menu'
import { iniciales } from '@/utils/etiquetas'
import Icono from './Icono.vue'
import Logo from './Logo.vue'

const store = useUserStore()
const route = useRoute()
const salir = useSalir()
const { oscuro, cambiarTema } = useTema()

const menu = computed(() => (store.isEspecialista ? MENU_ESPECIALISTA : MENU_PACIENTE))
const abajo = computed(() => [...menu.value.filter(i => i.movil), ...(store.isEspecialista ? [MAS] : [])])
const inicio = computed(() => menu.value[0].ruta)
const perfil = computed(() => (store.isEspecialista ? '/esp/perfil' : '/perfil'))
const nombre = computed(() => store.profile?.nombre?.trim() || store.authUser?.name || store.authUser?.email?.split('@')[0] || '')

function activo(i) {
  if (route.path.startsWith(i.ruta) || (i.incluye && route.path.startsWith(i.incluye))) return true
  return i === MAS && !abajo.value.some(x => x !== MAS && activo(x))
}
</script>

<style scoped>
.lado { width: 248px; flex: none; background: var(--side); color: var(--side-tx); padding: 24px 16px 16px; display: flex; flex-direction: column; gap: 28px; position: sticky; top: 0; height: 100dvh; overflow-y: auto; }
.marca { padding: 0 8px; }
.it { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 12px; border-radius: 8px; font-weight: 500; width: 100%; transition: background .15s; }
.it:hover { background: rgba(255, 255, 255, .08); } .it.on { background: var(--side-on); color: #fff; font-weight: 600; }
.grupo { padding: 16px 12px 4px; font-size: 14px; line-height: 20px; }
.pie { margin-top: auto; } .yo { padding: 12px 4px 0 8px; margin-top: 8px; border-top: 1px solid rgba(255, 255, 255, .16); }
.nom, .correo { display: block; } .nom { color: #fff; }
.claro { color: #fff; } .claro:hover:enabled { background: rgba(255, 255, 255, .12); }
.arriba { height: 60px; padding: 0 8px 0 16px; background: var(--side); align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 100; }
.abajo { position: fixed; inset: auto 0 0; z-index: 100; background: var(--sf); border-top: 1px solid var(--ln); padding: 8px 4px calc(8px + env(safe-area-inset-bottom)); }
.abajo a { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 13px; line-height: 18px; font-weight: 500; color: var(--mu); }
.abajo span { width: 56px; height: 30px; border-radius: 15px; display: flex; align-items: center; justify-content: center; }
.abajo .on { color: var(--brand); font-weight: 700; } .abajo .on span { background: var(--brand-t); }
</style>
