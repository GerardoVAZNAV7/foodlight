<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab"><div class="col g4"><h1>Recetas</h1><p v-if="!loading" class="mut">{{ recetas.length }} en el catálogo</p></div><router-link to="/esp/recetas/nueva" class="bt pri"><Icono n="plus" />Nueva receta</router-link></div>
    <div class="filtros"><Buscador v-model="busqueda" texto="Buscar receta" /><select v-model="filtroTipo" class="inp" aria-label="Tiempo de comida"><option value="">Todos los tiempos</option><option v-for="m in COMIDAS" :key="m.key" :value="m.key">{{ m.label }}</option></select></div>

    <Vacio v-if="loading" cargando>Cargando recetas...</Vacio>
    <Vacio v-else-if="!recetasFiltradas.length" :icono="recetas.length ? 'search-x' : 'utensils'" :titulo="recetas.length ? 'Sin resultados' : 'Aún no hay recetas'">{{ recetas.length ? 'Prueba con otro nombre o tiempo de comida.' : 'Crea la primera con alimentos del catálogo.' }}</Vacio>
    <div v-else class="pn np">
      <div v-for="r in recetasFiltradas" :key="r.id" class="li fila">
        <span class="pic foto"><Icono :n="comida(r.tipo_comida).icono" :s="24" /><img v-if="r.imagen_url" :src="r.imagen_url" alt="" loading="lazy" @error="$event.target.style.display = 'none'" /></span>
        <span class="col fx"><b>{{ r.nombre }}</b><span class="s mut">{{ [comida(r.tipo_comida).label, r.tiempo_min && `${r.tiempo_min} min`, `${r.porciones} ${r.porciones == 1 ? 'porción' : 'porciones'}`].filter(Boolean).join(' · ') }}</span></span>
        <span class="pill" :class="{ off: !r.activa }">{{ r.activa ? 'Activa' : 'En pausa' }}</span>
        <span class="row acc"><router-link :to="`/esp/recetas/${r.id}`" class="ib" :aria-label="'Editar ' + r.nombre" title="Editar"><Icono n="pencil" /></router-link><button type="button" class="ib" :aria-label="(r.activa ? 'Pausar ' : 'Activar ') + r.nombre" :title="r.activa ? 'Pausar' : 'Activar'" @click="toggleActiva(r)"><Icono :n="r.activa ? 'pause' : 'play'" /></button><button type="button" class="ib dan" :aria-label="'Eliminar ' + r.nombre" title="Eliminar" @click="confirmDelete = r"><Icono n="trash-2" /></button></span>
      </div>
    </div>
    <Confirmar :abierta="!!confirmDelete" titulo="Eliminar receta" :ocupado="eliminando" @cerrar="confirmDelete = null" @aceptar="confirmarEliminar">Se eliminará <b>{{ confirmDelete?.nombre }}</b> con sus ingredientes. No se puede deshacer.</Confirmar>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { supabase } from '@/services/supabase'
import { COMIDAS, comida } from '@/utils/etiquetas'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Vacio from '@/components/Vacio.vue'
import Buscador from '@/components/Buscador.vue'
import Confirmar from '@/components/Confirmar.vue'

const toast = reactive({ show: false, message: '', type: 'success' })
const loading = ref(false)
const eliminando = ref(false)
const recetas = ref([])
const busqueda = ref('')
const filtroTipo = ref('')
const confirmDelete = ref(null)

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

const recetasFiltradas = computed(() => {
  let arr = recetas.value
  if (busqueda.value) arr = arr.filter(r => r.nombre.toLowerCase().includes(busqueda.value.toLowerCase()))
  if (filtroTipo.value) arr = arr.filter(r => r.tipo_comida === filtroTipo.value)
  return arr
})

async function cargar() {
  loading.value = true
  try {
    const { data } = await supabase.from('recetas').select('*').order('nombre')
    recetas.value = data || []
  } catch (e) {
    showToast('Error al cargar recetas: ' + e.message, 'error')
  } finally {
    loading.value = false
  }
}

async function toggleActiva(r) {
  const { error } = await supabase.from('recetas').update({ activa: !r.activa }).eq('id', r.id)
  if (!error) { showToast(r.activa ? 'Receta pausada' : 'Receta activada', 'info'); cargar() }
  else showToast('Error: ' + error.message, 'error')
}

async function confirmarEliminar() {
  if (!confirmDelete.value) return
  eliminando.value = true
  try {
    await supabase.from('receta_ingredientes').delete().eq('receta_id', confirmDelete.value.id)
    const { error } = await supabase.from('recetas').delete().eq('id', confirmDelete.value.id)
    if (error) throw error
    showToast('Receta eliminada', 'info')
    confirmDelete.value = null
    cargar()
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    eliminando.value = false
  }
}

onMounted(cargar)
</script>

<style scoped>.foto { width: 56px; height: 56px; border-radius: 8px; flex: none; } @media (max-width: 599px) { .fila { flex-wrap: wrap; } .acc { width: 100%; justify-content: flex-end; margin-top: -8px; } }</style>
