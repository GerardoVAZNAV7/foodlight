<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <router-link to="/dashboard" class="volver"><Icono n="arrow-left" />Pacientes</router-link>

    <Vacio v-if="loading && !paciente" cargando>Cargando paciente...</Vacio>
    <Vacio v-else-if="!paciente?.id" icono="user" titulo="No encontramos a este paciente">Puede que ya no esté asignado a ti.</Vacio>
    <template v-else>
      <section class="pn">
        <div class="cab">
          <div class="row g16"><span class="av xl">{{ iniciales(paciente.nombre) }}</span><div class="col g8"><div><h1>{{ paciente.nombre || 'Sin nombre' }}</h1><p class="mut">{{ [paciente._edad ? `${paciente._edad} años` : 'Edad sin registrar', sexoLabel].filter(Boolean).join(', ') }}</p></div>
            <div class="row g6 wrap"><Padecimiento v-for="k in padecimientos" :key="k" :clave="k" :nombre="nombreCond[k]" /><span v-if="!padecimientos.length" class="mut s">Sin padecimientos</span></div></div></div>
          <router-link :to="{ path: '/esp/reportes', query: { paciente: paciente.id } }" class="bt sec"><Icono n="chart-column" />Ver reporte</router-link>
        </div>
        <hr class="hr" />
        <div class="datos">
          <Dato titulo="Peso">{{ paciente.peso_kg ? num(paciente.peso_kg) + ' kg' : '—' }}</Dato><Dato titulo="Estatura">{{ paciente.talla_cm ? num(paciente.talla_cm) + ' cm' : '—' }}</Dato><Dato titulo="IMC" :nota="imcLabel">{{ imc }}</Dato><Dato titulo="Meta diaria">{{ num(tdee) }} kcal</Dato>
        </div>
      </section>

      <div class="tabs" role="tablist"><button v-for="t in tabs" :key="t.key" type="button" role="tab" :aria-selected="tabActual === t.key" :class="{ on: tabActual === t.key }" @click="tabActual = t.key">{{ t.label }}</button></div>

      <form v-if="tabActual === 'perfil'" class="col g16" @submit.prevent="guardar">
        <div class="par">
          <section class="pn">
            <h2>Datos personales</h2>
            <div class="campos">
              <div class="field todo"><label for="pn">Nombre completo</label><input id="pn" v-model="editForm.nombre" class="inp" /></div>
              <div class="field"><label for="pf">Fecha de nacimiento</label><input id="pf" v-model="editForm.fecha_nacimiento" type="date" class="inp" /></div>
              <div class="field"><label for="ps">Sexo</label><select id="ps" v-model="editForm.sexo" class="inp"><option value="">Seleccionar</option><option value="M">Masculino</option><option value="F">Femenino</option></select></div>
              <div class="field"><label for="pp">Peso (kg)</label><input id="pp" v-model.number="editForm.peso_kg" type="number" min="20" max="300" step="0.1" class="inp" /></div>
              <div class="field"><label for="pt">Estatura (cm)</label><input id="pt" v-model.number="editForm.talla_cm" type="number" min="50" max="250" step="0.1" class="inp" /></div>
              <div class="field todo"><label for="pa">Actividad física</label><select id="pa" v-model="editForm.actividad" class="inp"><option v-for="a in ACTIVIDAD" :key="a.v" :value="a.v">{{ a.t }}</option></select></div>
            </div>
          </section>
          <section class="pn">
            <h2>Padecimientos</h2>
            <div class="col g8"><Opcion v-for="c in condEditables" :key="c.id" v-model="editForm.condiciones[c.clave]" :icono="iconoPadecimiento(c.clave, c.icono)">{{ c.nombre }}</Opcion></div>
            <p class="row g8 top s mut"><Icono n="info" :s="18" /><span>El sobrepeso y la obesidad se calculan con el peso y la estatura.</span></p>
          </section>
        </div>
        <div class="row g16 end wrap"><span v-if="isDirty" class="mut" role="status">Tienes cambios sin guardar</span><button type="submit" class="bt pri" :disabled="guardando"><Icono v-if="guardando" n="loader-circle" class="girar" />{{ guardando ? 'Guardando...' : 'Guardar cambios' }}</button></div>
      </form>

      <div v-if="tabActual === 'diario'" class="col g16">
        <div class="row btw g12 wrap">
          <h2 class="fecha">{{ fechaFormateada }}</h2>
          <div class="row g8"><button type="button" class="ib marco" aria-label="Día anterior" @click="irDia(-1)"><Icono n="chevron-left" /></button><button type="button" class="ib marco" aria-label="Día siguiente" :disabled="fechaDiario >= fechaLocal()" @click="irDia(1)"><Icono n="chevron-right" /></button></div>
        </div>
        <Vacio v-if="!entradasDiario.length" icono="notebook-pen" titulo="Sin registros este día">El paciente no anotó alimentos.</Vacio>
        <template v-else>
          <section class="pn"><div class="row btw g16 wrap"><span><b class="nm">{{ num(totalKcal) }}</b> <span class="mut">de {{ num(tdee) }} kcal</span></span><Mezcla :valor="totalesSem" :barra="false" /></div><Mezcla :valor="totalesSem" :conteo="false" /></section>
          <section v-for="m in COMIDAS.filter(m => entradasPorTipo[m.key].length)" :key="m.key" class="pn np"><h3 class="hd inicio"><Icono :n="m.icono" class="bc" />{{ m.label }}</h3><Entrada v-for="e in entradasPorTipo[m.key]" :key="e.id" :e="e" class="linea">{{ e.origen === 'receta' ? 'Receta' : 'Alimento' }}</Entrada></section>
        </template>
      </div>

      <template v-if="tabActual === 'dietas'">
        <Vacio v-if="!dietasPaciente.length" icono="salad" titulo="Sin dietas asignadas">Crea una dieta y asígnasela a este paciente.<template #accion><router-link to="/esp/dietas" class="bt pri">Ir a Dietas</router-link></template></Vacio>
        <div v-else class="par"><section v-for="d in dietasPaciente" :key="d.id" class="pn"><Dieta :d="d" /></section></div>
      </template>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { supabase } from '@/services/supabase'
import { ACTIVIDAD, COMIDAS, POR_IMC, activos, iconoPadecimiento, iniciales, num } from '@/utils/etiquetas'
import { fechaLocal } from '@/utils/fecha'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Vacio from '@/components/Vacio.vue'
import Dato from '@/components/Dato.vue'
import Dieta from '@/components/Dieta.vue'
import Entrada from '@/components/Entrada.vue'
import Mezcla from '@/components/Mezcla.vue'
import Opcion from '@/components/Opcion.vue'
import Padecimiento from '@/components/Padecimiento.vue'

const route = useRoute()
const toast = reactive({ show: false, message: '', type: 'success' })

const loading = ref(false)
const guardando = ref(false)
const paciente = ref(null)
const todasCondiciones = ref([])
const entradasDiario = ref([])
const dietasPaciente = ref([])
const tabActual = ref('perfil')
const isDirty = ref(false)
const fechaDiario = ref(fechaLocal())

const editForm = reactive({
  nombre: '', fecha_nacimiento: '', sexo: '',
  peso_kg: null, talla_cm: null, actividad: '1.375',
  condiciones: {},
})

const tabs = [
  { key: 'perfil', label: 'Perfil' },
  { key: 'diario', label: 'Diario' },
  { key: 'dietas', label: 'Dietas' },
]

const sexoLabel = computed(() =>
  paciente.value?.sexo === 'M' ? 'Masculino' : paciente.value?.sexo === 'F' ? 'Femenino' : ''
)

const padecimientos = computed(() => activos(paciente.value?._condiciones))
const nombreCond = computed(() => Object.fromEntries(todasCondiciones.value.map(c => [c.clave, c.nombre])))
const condEditables = computed(() => todasCondiciones.value.filter(c => c.clave !== 'ninguna' && !POR_IMC.includes(c.clave)))

const imc = computed(() => {
  const p = paciente.value
  if (!p?.peso_kg || !p?.talla_cm) return '—'
  const h = p.talla_cm / 100
  return (p.peso_kg / (h * h)).toFixed(1)
})
const imcLabel = computed(() => {
  const v = parseFloat(imc.value)
  if (isNaN(v)) return '—'
  if (v < 18.5) return 'Bajo peso'
  if (v < 25)   return 'Normal'
  if (v < 30)   return 'Sobrepeso'
  return 'Obesidad'
})

const tdee = computed(() => {
  const p = paciente.value
  const dietaActiva = dietasPaciente.value.find(d => d.activa)
  if (dietaActiva?.kcal_objetivo) return dietaActiva.kcal_objetivo
  if (!p?.peso_kg || !p?.talla_cm || !p?._edad || !p?.sexo) return 2000
  const tmb = p.sexo === 'M'
    ? 10 * p.peso_kg + 6.25 * p.talla_cm - 5 * p._edad + 5
    : 10 * p.peso_kg + 6.25 * p.talla_cm - 5 * p._edad - 161
  return Math.round(tmb * parseFloat(p.actividad || 1.375))
})

const totalKcal = computed(() =>
  Math.round(entradasDiario.value.reduce((s, e) =>
    s + parseFloat(e.origen === 'receta' ? (e.receta_kcal || 0) : (e.alimento_kcal || 0)), 0))
)
const totalesSem = computed(() => {
  const t = { verde: 0, amarillo: 0, rojo: 0 }
  for (const e of entradasDiario.value) {
    const c = e.color_semaforo
    if (c && t[c] !== undefined) t[c]++
  }
  return t
})
const entradasPorTipo = computed(() => {
  const m = {}
  for (const meal of COMIDAS)
    m[meal.key] = entradasDiario.value.filter(e => e.tipo_comida === meal.key)
  return m
})

const fechaFormateada = computed(() =>
  new Date(fechaDiario.value + 'T12:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
)

function irDia(delta) {
  const d = new Date(fechaDiario.value + 'T12:00')
  d.setDate(d.getDate() + delta)
  fechaDiario.value = d.toISOString().split('T')[0]
}

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

async function cargar() {
  loading.value = true
  const uid = route.params.id
  const [{ data: p }, { data: conds }, { data: todasConds }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('usuario_condiciones').select('condicion_id, activa, condiciones_medicas(clave)').eq('usuario_id', uid).eq('activa', true),
    supabase.from('condiciones_medicas').select('*').order('nombre'),
  ])
  todasCondiciones.value = todasConds || []
  const condiciones = {}
  for (const c of conds || []) condiciones[c.condiciones_medicas.clave] = true
  let edad = null
  if (p?.fecha_nacimiento) {
    const [y, m, d] = p.fecha_nacimiento.split('-').map(Number)
    const hoyDate = new Date(); edad = hoyDate.getFullYear() - y
    if (new Date(hoyDate.getFullYear(), m - 1, d) > hoyDate) edad--
  }
  paciente.value = { ...p, _condiciones: condiciones, _edad: edad }
  // Poblar form
  editForm.nombre = p?.nombre || ''
  editForm.fecha_nacimiento = p?.fecha_nacimiento || ''
  editForm.sexo = p?.sexo || ''
  editForm.peso_kg = p?.peso_kg || null
  editForm.talla_cm = p?.talla_cm || null
  editForm.actividad = String(p?.actividad || '1.375')
  const c = {}
  for (const cond of todasConds || []) c[cond.clave] = !!condiciones[cond.clave]
  editForm.condiciones = c
  nextTick(() => { isDirty.value = false })
  await cargarDiario()
  await cargarDietas()
  loading.value = false
}

async function cargarDiario() {
  const { data } = await supabase
    .from('diario_alimenticio')
    .select('*')
    .eq('user_id', route.params.id)
    .eq('fecha', fechaDiario.value)
    .order('created_at')
  entradasDiario.value = data || []
}

async function cargarDietas() {
  const { data } = await supabase
    .from('dietas')
    .select('*')
    .eq('paciente_id', route.params.id)
    .order('created_at', { ascending: false })
  dietasPaciente.value = data || []
}

async function guardar() {
  guardando.value = true
  showToast('Guardando...', 'loading')
  try {
    const { error } = await supabase.from('profiles').update({
      nombre: editForm.nombre.trim(),
      fecha_nacimiento: editForm.fecha_nacimiento || null,
      sexo: editForm.sexo || null,
      peso_kg: editForm.peso_kg || null,
      talla_cm: editForm.talla_cm || null,
      actividad: parseFloat(editForm.actividad) || 1.375,
      updated_at: new Date().toISOString(),
    }).eq('id', route.params.id)
    if (error) throw error

    // Obesidad y sobrepeso salen del IMC
    const h = parseFloat(editForm.talla_cm) / 100
    const bmi = parseFloat(editForm.peso_kg) / (h * h)
    if (bmi) {
      editForm.condiciones.obesidad = bmi >= 30
      editForm.condiciones.sobrepeso = bmi >= 25 && bmi < 30
    }
    const { error: cErr } = await supabase.from('usuario_condiciones').upsert(
      todasCondiciones.value.map(cond => ({
        usuario_id: route.params.id,
        condicion_id: cond.id,
        activa: !!editForm.condiciones[cond.clave],
        fecha_inicio: fechaLocal(),
      })), { onConflict: 'usuario_id,condicion_id' })
    if (cErr) throw cErr
    showToast('Cambios guardados', 'success')
    await cargar()
  } catch (e) {
    showToast('No se pudo guardar: ' + e.message, 'error')
  } finally {
    guardando.value = false
  }
}

watch(editForm, () => { isDirty.value = true }, { deep: true })
watch(fechaDiario, cargarDiario)
onMounted(cargar)
</script>

<style scoped>.fecha::first-letter { text-transform: uppercase; } .linea { border-top: 1px solid var(--ln) !important; } .inicio { justify-content: flex-start; }</style>
