<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab"><div class="col g4"><h1>Dietas</h1><p class="mut">Crea planes y asígnalos a tus pacientes</p></div><button type="button" class="bt pri" @click="abrirModal()"><Icono n="plus" />Nueva dieta</button></div>
    <div class="filtros"><Buscador v-model="busqueda" texto="Buscar dieta" /><select v-model="pacienteFiltro" class="inp" aria-label="Paciente"><option value="">Todos los pacientes</option><option v-for="p in pacientes" :key="p.id" :value="p.id">{{ p.nombre || 'Sin nombre' }}</option></select></div>

    <Vacio v-if="loading" cargando>Cargando dietas...</Vacio>
    <Vacio v-else-if="!dietasFiltradas.length" :icono="dietas.length ? 'search-x' : 'salad'" :titulo="dietas.length ? 'Sin resultados' : 'Aún no hay dietas'">{{ dietas.length ? 'Prueba con otro nombre o paciente.' : 'Crea la primera y asígnala a un paciente.' }}</Vacio>
    <div v-else class="par">
      <article v-for="d in dietasFiltradas" :key="d.id" class="pn">
        <Dieta :d="d"><template #sub><span class="row g6 mut"><Icono n="user" :s="16" />{{ d._paciente_nombre || 'Sin asignar' }}</span></template></Dieta>
        <hr class="hr abajo" />
        <div class="row g8 wrap"><button type="button" class="bt txt sm" @click="abrirModal(d)"><Icono n="pencil" :s="18" />Editar</button><button type="button" class="bt txt sm" @click="toggleActiva(d)"><Icono :n="d.activa ? 'pause' : 'play'" :s="18" />{{ d.activa ? 'Pausar' : 'Activar' }}</button><button type="button" class="bt dan sm" @click="confirmDelete = d"><Icono n="trash-2" :s="18" />Eliminar</button></div>
      </article>
    </div>

    <Hoja :abierta="modal.open" :titulo="modal.editando ? 'Editar dieta' : 'Nueva dieta'" @cerrar="cerrarModal">
      <form class="col g20" @submit.prevent="guardar">
        <div class="campos">
          <div class="field todo"><label for="dn">Nombre</label><input id="dn" v-model="form.nombre" class="inp" required /></div>
          <div class="field todo"><label for="dp">Paciente</label><select id="dp" v-model="form.paciente_id" class="inp"><option value="">Sin asignar</option><option v-for="p in pacientes" :key="p.id" :value="p.id">{{ p.nombre || 'Sin nombre' }}</option></select></div>
          <div class="field todo"><label for="dd">Descripción</label><textarea id="dd" v-model="form.descripcion" class="inp" rows="2"></textarea></div>
          <div class="field"><label for="dk">Calorías al día (kcal)</label><input id="dk" v-model.number="form.kcal_objetivo" type="number" min="500" max="6000" step="any" class="inp" /></div>
          <div class="field"><label for="du">Duración (días)</label><input id="du" v-model.number="form.duracion_dias" type="number" min="1" max="365" class="inp" /></div>
        </div>
        <h3>Macronutrientes al día</h3>
        <div class="campos"><div v-for="m in MACROS" :key="m.k" class="field"><label :for="m.k">{{ m.t }} (g)</label><input :id="m.k" v-model.number="form[m.k]" type="number" min="0" step="any" class="inp" /></div></div>
        <p v-if="kcalMacros" class="aviso" :class="cuadra ? 't-verde' : 't-amarillo'"><Icono :n="cuadra ? 'circle-check' : 'info'" /><span>Estos macronutrientes suman {{ num(kcalMacros) }} kcal<template v-if="form.kcal_objetivo"> de {{ num(form.kcal_objetivo) }}</template>.</span></p>
        <div class="field"><label for="dt">Notas para el paciente</label><textarea id="dt" v-model="form.notas" class="inp"></textarea></div>
        <Opcion v-model="form.activa">Dieta activa: sus metas aparecen en el diario del paciente</Opcion>
        <div class="row g12 end"><button type="button" class="bt sec" @click="cerrarModal">Cancelar</button><button type="submit" class="bt pri" :disabled="guardando"><Icono v-if="guardando" n="loader-circle" class="girar" />{{ guardando ? 'Guardando...' : modal.editando ? 'Guardar cambios' : 'Crear dieta' }}</button></div>
      </form>
    </Hoja>
    <Confirmar :abierta="!!confirmDelete" titulo="Eliminar dieta" :ocupado="eliminando" @cerrar="confirmDelete = null" @aceptar="confirmarEliminar">Se eliminará <b>{{ confirmDelete?.nombre }}</b>. No se puede deshacer.</Confirmar>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { supabase } from '@/services/supabase'
import { num } from '@/utils/etiquetas'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Hoja from '@/components/Hoja.vue'
import Vacio from '@/components/Vacio.vue'
import Dieta from '@/components/Dieta.vue'
import Opcion from '@/components/Opcion.vue'
import Buscador from '@/components/Buscador.vue'
import Confirmar from '@/components/Confirmar.vue'

const store = useUserStore()
const toast = reactive({ show: false, message: '', type: 'success' })
const loading = ref(false)
const guardando = ref(false)
const eliminando = ref(false)
const dietas = ref([])
const pacientes = ref([])
const busqueda = ref('')
const pacienteFiltro = ref('')
const confirmDelete = ref(null)
const modal = reactive({ open: false, editando: false, id: null })

const formBase = () => ({
  nombre: '', descripcion: '', paciente_id: '',
  kcal_objetivo: null, duracion_dias: null,
  prot_g: null, carbs_g: null, grasas_g: null, fibra_g: null,
  notas: '', activa: true,
})
const form = reactive(formBase())

const MACROS = [
  { k: 'prot_g', t: 'Proteína' }, { k: 'carbs_g', t: 'Carbohidratos' },
  { k: 'grasas_g', t: 'Grasas' }, { k: 'fibra_g', t: 'Fibra' },
]
const kcalMacros = computed(() => Math.round((form.prot_g || 0) * 4 + (form.carbs_g || 0) * 4 + (form.grasas_g || 0) * 9))
const cuadra = computed(() => !form.kcal_objetivo || Math.abs(kcalMacros.value - form.kcal_objetivo) <= form.kcal_objetivo * 0.05)

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

const dietasFiltradas = computed(() => {
  let arr = dietas.value
  if (busqueda.value) arr = arr.filter(d => d.nombre.toLowerCase().includes(busqueda.value.toLowerCase()))
  if (pacienteFiltro.value) arr = arr.filter(d => d.paciente_id === pacienteFiltro.value)
  return arr
})

async function cargar() {
  loading.value = true
  const uid = store.authUser?.id
  try {
    const [{ data: dietasData }, { data: pacs }] = await Promise.all([
      supabase.from('dietas').select('*').eq('especialista_id', uid).order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, nombre').eq('especialista_id', uid).eq('especialista', false).order('nombre'),
    ])
    pacientes.value = pacs || []
    const pacMap = Object.fromEntries((pacs || []).map(p => [p.id, p.nombre]))
    dietas.value = (dietasData || []).map(d => ({
      ...d,
      _paciente_nombre: d.paciente_id ? (pacMap[d.paciente_id] || 'Paciente no encontrado') : null,
    }))
  } catch (e) {
    showToast('Error al cargar dietas: ' + e.message, 'error')
    dietas.value = []
    pacientes.value = []
  } finally {
    loading.value = false
  }
}

function abrirModal(d = null) {
  Object.assign(form, formBase())
  if (d) {
    Object.assign(form, {
      nombre:        d.nombre || '',
      descripcion:   d.descripcion || '',
      paciente_id:   d.paciente_id || '',
      kcal_objetivo: d.kcal_objetivo ?? null,
      duracion_dias: d.duracion_dias ?? null,
      prot_g:        d.prot_g ?? null,
      carbs_g:       d.carbs_g ?? null,
      grasas_g:      d.grasas_g ?? null,
      fibra_g:       d.fibra_g ?? null,
      notas:         d.notas || '',
      activa:        d.activa ?? true,
    })
    modal.editando = true; modal.id = d.id
  } else {
    modal.editando = false; modal.id = null
  }
  modal.open = true
}

function cerrarModal() { modal.open = false }

async function guardar() {
  if (!form.nombre.trim()) { showToast('El nombre es obligatorio.', 'error'); return }
  guardando.value = true
  showToast('Guardando...', 'loading')
  try {
    const vacios = Object.fromEntries(['kcal_objetivo', 'duracion_dias', ...MACROS.map(m => m.k)].map(k => [k, form[k] === '' ? null : form[k]]))
    const payload = {
      ...form,
      ...vacios,
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || null,
      notas: form.notas.trim() || null,
      paciente_id: form.paciente_id || null,
      especialista_id: store.authUser.id,
    }
    let error
    if (modal.editando) {
      ;({ error } = await supabase.from('dietas').update(payload).eq('id', modal.id))
    } else {
      ;({ error } = await supabase.from('dietas').insert(payload))
    }
    if (error) throw error
    showToast(modal.editando ? 'Dieta actualizada' : 'Dieta creada', 'success')
    cerrarModal(); cargar()
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    guardando.value = false
  }
}

async function toggleActiva(d) {
  const { error } = await supabase.from('dietas').update({ activa: !d.activa }).eq('id', d.id)
  if (!error) { showToast(d.activa ? 'Dieta pausada' : 'Dieta activada', 'info'); cargar() }
  else showToast('Error: ' + error.message, 'error')
}

async function confirmarEliminar() {
  if (!confirmDelete.value) return
  eliminando.value = true
  try {
    const { error } = await supabase.from('dietas').delete().eq('id', confirmDelete.value.id)
    if (error) throw error
    showToast('Dieta eliminada', 'info'); confirmDelete.value = null; cargar()
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    eliminando.value = false
  }
}

onMounted(cargar)
</script>

<style scoped>.abajo { margin-top: auto; } .par { align-items: stretch; }</style>
