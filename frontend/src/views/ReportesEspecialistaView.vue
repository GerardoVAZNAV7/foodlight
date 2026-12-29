<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab">
      <div class="col g4"><h1>Reportes</h1><p v-if="pacienteSeleccionado && fechaInicioFormateada" class="mut">Del {{ fechaInicioFormateada }} al {{ fechaFinFormateada }}</p></div>
      <div v-if="stats" class="row g12"><button type="button" class="bt sec" :disabled="!!generando" @click="exportarPDF"><Icono :n="generando === 'pdf' ? 'loader-circle' : 'file-text'" :class="{ girar: generando === 'pdf' }" />PDF</button><button type="button" class="bt sec" :disabled="!!generando" @click="exportarExcel"><Icono :n="generando === 'excel' ? 'loader-circle' : 'download'" :class="{ girar: generando === 'excel' }" />Excel</button></div>
    </div>
    <div class="filtros"><select v-model="pacienteSeleccionado" class="inp" aria-label="Paciente" @change="onCambioPaciente"><option value="">Elige un paciente</option><option v-for="p in pacientes" :key="p.id" :value="p.id">{{ p.nombre || 'Sin nombre' }}</option></select><Segmentos :model-value="config.period" :opciones="periods" nombre="Período" @update:model-value="setPeriod" /></div>
    <div v-if="config.period === 'custom'" class="row g12 wrap"><div class="field"><label for="fi">Desde</label><input id="fi" v-model="config.fechaInicio" type="date" class="inp" :max="config.fechaFin || hoy()" /></div><div class="field"><label for="ff">Hasta</label><input id="ff" v-model="config.fechaFin" type="date" class="inp" :min="config.fechaInicio" :max="hoy()" /></div></div>

    <Vacio v-if="!pacienteSeleccionado" icono="users" titulo="Elige un paciente">Verás sus calorías, su semáforo y lo que más come.</Vacio>
    <template v-else>
      <section v-if="pacienteInfo" class="pn">
        <div class="row g16 wrap btw">
          <router-link :to="`/esp/paciente/${pacienteSeleccionado}`" class="row g12"><span class="av">{{ iniciales(pacienteInfo.nombre) }}</span><b class="nm">{{ pacienteInfo.nombre || 'Sin nombre' }}</b></router-link>
          <div class="row g6 wrap"><Padecimiento v-for="k in activos(pacienteInfo._condiciones)" :key="k" :clave="k" /></div>
        </div>
        <div class="datos"><Dato titulo="Peso">{{ pacienteInfo.peso_kg ? num(pacienteInfo.peso_kg) + ' kg' : '—' }}</Dato><Dato titulo="IMC">{{ imc(pacienteInfo) }}</Dato><Dato titulo="Meta diaria">{{ num(tdee) }} kcal</Dato></div>
      </section>
      <Vacio v-if="cargando" cargando>Preparando el reporte...</Vacio>
      <ReporteResumen v-else-if="stats" :stats="stats" :meta="tdee" />
      <Vacio v-else icono="chart-column" titulo="Sin registros en este período">Prueba con un período más largo.</Vacio>
    </template>
  </div>
</template>
<script setup>
import { ref, computed, reactive, watch, onMounted } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { useRoute } from 'vue-router'
import { supabase } from '@/services/supabase'
import { fechaLocal } from '@/utils/fecha'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Vacio from '@/components/Vacio.vue'
import Segmentos from '@/components/Segmentos.vue'
import ReporteResumen from '@/components/ReporteResumen.vue'
import Dato from '@/components/Dato.vue'
import Padecimiento from '@/components/Padecimiento.vue'
import { PADECIMIENTOS, activos, iniciales, num } from '@/utils/etiquetas'

const store = useUserStore()
const route = useRoute()
const toast = reactive({ show: false, message: '', type: 'success' })

const pacientes = ref([])
const pacienteSeleccionado = ref('')
const pacienteInfo = ref(null)
const stats = ref(null)
const cargando = ref(false)
const generando = ref(null)

const periods = [
  { key: '7',      label: '7 días' },
  { key: '14',     label: '14 días' },
  { key: '30',     label: '30 días' },
  { key: 'year',   label: 'Año' },
  { key: 'custom', label: 'Elegir fechas' },
]
const config = reactive({ period: '7', fechaInicio: '', fechaFin: '' })

const hoy = () => fechaLocal()

function getPeriodDates(period) {
  const inicio = new Date()
  if (period === 'year') inicio.setMonth(0, 1)
  else inicio.setDate(inicio.getDate() - (Number(period) - 1))
  return { inicio: fechaLocal(inicio), fin: fechaLocal() }
}

function setPeriod(p) {
  config.period = p
  if (p !== 'custom') {
    const d = getPeriodDates(p)
    config.fechaInicio = d.inicio
    config.fechaFin = d.fin
  }
}

const fechaActual = computed(() => {
  if (config.period === 'custom') return { inicio: config.fechaInicio, fin: config.fechaFin }
  return getPeriodDates(config.period)
})

const fmtOpts = { day: 'numeric', month: 'long', year: 'numeric' }
const fechaInicioFormateada = computed(() =>
  fechaActual.value.inicio ? new Date(fechaActual.value.inicio + 'T12:00').toLocaleDateString('es-MX', fmtOpts) : ''
)
const fechaFinFormateada = computed(() =>
  fechaActual.value.fin ? new Date(fechaActual.value.fin + 'T12:00').toLocaleDateString('es-MX', fmtOpts) : ''
)

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

function imc(p) {
  if (!p?.peso_kg || !p?.talla_cm) return '—'
  const h = p.talla_cm / 100
  return (p.peso_kg / (h * h)).toFixed(1)
}

const tdee = computed(() => {
  const p = pacienteInfo.value
  if (p?._dieta?.kcal_objetivo) return p._dieta.kcal_objetivo
  if (!p?.peso_kg || !p?.talla_cm || !p?._edad || !p?.sexo) return 2000
  const tmb = p.sexo === 'M'
    ? 10 * p.peso_kg + 6.25 * p.talla_cm - 5 * p._edad + 5
    : 10 * p.peso_kg + 6.25 * p.talla_cm - 5 * p._edad - 161
  return Math.round(tmb * parseFloat(p.actividad || 1.375))
})


async function cargarPacientes() {
  const uid = store.authUser?.id
  if (!uid) return
  const { data } = await supabase
    .from('profiles')
    .select('id, nombre')
    .eq('especialista_id', uid)
    .eq('especialista', false)
    .order('nombre')
  pacientes.value = data || []
}

async function onCambioPaciente() {
  if (!pacienteSeleccionado.value) { pacienteInfo.value = null; stats.value = null; return }
  await cargarInfoPaciente()
  await cargarDatos()
}

async function cargarInfoPaciente() {
  const uid = pacienteSeleccionado.value
  const [{ data: p }, { data: conds }, { data: dietasData }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('usuario_condiciones')
      .select('condicion_id, activa, condiciones_medicas(clave)')
      .eq('usuario_id', uid).eq('activa', true),
    supabase.from('dietas').select('*').eq('paciente_id', uid).eq('activa', true)
      .order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])

  const condiciones = {}
  for (const c of conds || []) condiciones[c.condiciones_medicas.clave] = true
  const dieta = dietasData || null

  let edad = null
  if (p?.fecha_nacimiento) {
    const [y, m, d] = p.fecha_nacimiento.split('-').map(Number)
    const hoyDate = new Date()
    edad = hoyDate.getFullYear() - y
    if (new Date(hoyDate.getFullYear(), m - 1, d) > hoyDate) edad--
  }

  pacienteInfo.value = { ...p, _condiciones: condiciones, _edad: edad, _dieta: dieta }
}

async function cargarDatos() {
  const { inicio, fin } = fechaActual.value
  if (!inicio || !fin || !pacienteSeleccionado.value) return
  cargando.value = true
  stats.value = null
  try {
    const { data, error } = await supabase
      .from('diario_alimenticio')
      .select('*')
      .eq('user_id', pacienteSeleccionado.value)
      .gte('fecha', inicio)
      .lte('fecha', fin)
      .order('fecha')
    if (error) throw error
    stats.value = data?.length ? calcularStats(data, inicio, fin) : null
  } catch (e) {
    showToast('No se pudieron cargar los datos: ' + e.message, 'error')
  } finally {
    cargando.value = false
  }
}

function diffDias(inicio, fin) {
  return Math.round((new Date(fin) - new Date(inicio)) / 86400000) + 1
}

function r(n) { return Math.round(n * 10) / 10 }

function calcularStats(data, inicio, fin) {
  const totalDias = diffDias(inicio, fin)
  const porFecha = {}
  for (const e of data) {
    if (!porFecha[e.fecha]) porFecha[e.fecha] = { kcal: 0, prot: 0, carbs: 0, grasas: 0 }
    const d = porFecha[e.fecha]
    d.kcal   += parseFloat(e.origen === 'receta' ? (e.receta_kcal || 0) : (e.alimento_kcal || 0))
    d.prot   += parseFloat(e.alimento_prot   || 0)
    d.carbs  += parseFloat(e.alimento_carbs  || 0)
    d.grasas += parseFloat(e.alimento_grasas || 0)
  }
  const diasArr = Object.keys(porFecha).sort()
  const diasConRegistro = diasArr.length
  const promedioKcal = diasConRegistro
    ? Math.round(diasArr.reduce((s, d) => s + porFecha[d].kcal, 0) / diasConRegistro) : 0
  const kcalPorDia = []; const fechaLabels = []
  let cur = new Date(inicio + 'T12:00')
  const finDate = new Date(fin + 'T12:00')
  while (cur <= finDate) {
    const key = fechaLocal(cur)
    fechaLabels.push(key)
    kcalPorDia.push(Math.round(porFecha[key]?.kcal || 0))
    cur.setDate(cur.getDate() + 1)
  }
  const totalProt   = r(data.reduce((s, e) => s + parseFloat(e.alimento_prot   || 0), 0) / (diasConRegistro || 1))
  const totalCarbs  = r(data.reduce((s, e) => s + parseFloat(e.alimento_carbs  || 0), 0) / (diasConRegistro || 1))
  const totalGrasas = r(data.reduce((s, e) => s + parseFloat(e.alimento_grasas || 0), 0) / (diasConRegistro || 1))
  const semaforo = { verde: 0, amarillo: 0, rojo: 0 }
  for (const e of data) { const c = e.color_semaforo; if (c && semaforo[c] !== undefined) semaforo[c]++ }
  const freq = {}
  for (const e of data) {
    const nombre = e.origen === 'receta' ? (e.receta_nombre || '') : (e.alimento_nombre || '')
    const color  = e.color_semaforo || 'verde'
    if (!nombre) continue
    if (!freq[nombre]) freq[nombre] = { count: 0, color }
    freq[nombre].count++
  }
  const topAlimentos = Object.entries(freq)
    .sort((a, b) => b[1].count - a[1].count).slice(0, 8)
    .map(([nombre, v]) => ({ nombre, count: v.count, color: v.color }))
  const porTipo = { desayuno: 0, comida: 0, cena: 0, snack: 0 }
  for (const e of data) {
    const k = e.tipo_comida
    const kcal = parseFloat(e.origen === 'receta' ? (e.receta_kcal || 0) : (e.alimento_kcal || 0))
    if (porTipo[k] !== undefined) porTipo[k] += kcal
  }
  const enMeta = diasArr.filter(d => {
    const k = porFecha[d].kcal
    return k >= tdee.value * 0.9 && k <= tdee.value * 1.1
  }).length
  const cumplimientoMeta = diasConRegistro ? Math.round((enMeta / diasConRegistro) * 100) : 0
  return {
    totalDias, diasConRegistro, promedioKcal, totalEntradas: data.length, cumplimientoMeta,
    kcalPorDia, fechaLabels, macros: { prot: totalProt, carbs: totalCarbs, grasas: totalGrasas },
    semaforo, topAlimentos,
    porTipo: Object.entries(porTipo).map(([k, v]) => ({ tipo: k, kcal: Math.round(v) })),
    rawData: data, porFecha,
  }
}

function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) { res(); return }
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej
    document.head.appendChild(s)
  })
}

async function ensureJsPDF() {
  if (window.jspdf?.jsPDF) return
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
  await new Promise(res => setTimeout(res, 200))
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')
  await new Promise(res => setTimeout(res, 150))
}

async function exportarPDF() {
  if (!stats.value || !pacienteInfo.value) return
  generando.value = 'pdf'
  showToast('Generando PDF...', 'loading')
  try {
    await ensureJsPDF()
    const { jsPDF } = window.jspdf
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    const W = doc.internal.pageSize.getWidth()
    const p = pacienteInfo.value
    const s = stats.value
    doc.setFillColor(43, 52, 103); doc.rect(0, 0, W, 38, 'F')
    doc.setTextColor(255,255,255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18)
    doc.text('FoodLight: reporte de paciente', 14, 14)
    doc.setFontSize(10); doc.setFont('helvetica', 'normal')
    doc.text(`Paciente: ${p.nombre || '—'}`, 14, 23)
    doc.text(`Período: ${fechaInicioFormateada.value} - ${fechaFinFormateada.value}`, 14, 30)
    let y = 44
    doc.setTextColor(30,41,59); doc.setFont('helvetica', 'bold'); doc.setFontSize(13)
    doc.text('Datos del paciente', 14, y); y += 6
    doc.autoTable({
      startY: y,
      body: [
        ['Peso', p.peso_kg ? `${p.peso_kg} kg` : '—', 'Talla', p.talla_cm ? `${p.talla_cm} cm` : '—'],
        ['Edad', p._edad ? `${p._edad} años` : '—', 'IMC', imc(p)],
        ['Meta diaria', `${tdee.value} kcal/día`, 'Padecimientos', activos(p._condiciones).map(k => PADECIMIENTOS[k]?.nombre || k).join(', ') || 'Ninguno'],
      ],
      theme: 'plain', styles: { fontSize: 10, cellPadding: 2 },
      columnStyles: { 0: { fontStyle: 'bold', textColor: [71,85,105], cellWidth: 28 }, 1: { cellWidth: 52 }, 2: { fontStyle: 'bold', textColor: [71,85,105], cellWidth: 32 }, 3: { cellWidth: 52 } },
      margin: { left: 14, right: 14 },
    })
    y = doc.lastAutoTable.finalY + 10
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13)
    doc.text('Resumen estadístico', 14, y); y += 6
    doc.autoTable({
      startY: y,
      head: [['Métrica', 'Valor', 'Referencia']],
      body: [
        ['Días con registro', `${s.diasConRegistro} de ${s.totalDias}`, `${Math.round(s.diasConRegistro / s.totalDias * 100)}%`],
        ['Promedio kcal/día', `${s.promedioKcal} kcal`, `Meta: ${tdee.value} kcal`],
        ['Total registros', `${s.totalEntradas}`, ''],
        ['Días en meta', `${s.cumplimientoMeta}%`, '±10% de la meta'],
        ['Alimentos verdes', `${s.semaforo.verde}`, ''],
        ['Alimentos amarillos', `${s.semaforo.amarillo}`, ''],
        ['Alimentos rojos', `${s.semaforo.rojo}`, ''],
      ],
      headStyles: { fillColor: [43,52,103], textColor: 255 },
      styles: { fontSize: 10 }, margin: { left: 14, right: 14 },
    })
    const pageCount = doc.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(148,163,184)
      doc.text(`FoodLight · Reporte generado automáticamente · Página ${i} de ${pageCount}`, 14, 290)
    }
    doc.save(`FoodLight_Paciente_${p.nombre?.replace(/\s/g,'_') || 'reporte'}_${hoy()}.pdf`)
    showToast('PDF descargado', 'success')
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    generando.value = null
  }
}

async function exportarExcel() {
  if (!stats.value || !pacienteInfo.value) return
  generando.value = 'excel'
  showToast('Generando Excel...', 'loading')
  try {
    if (!window.XLSX) {
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js')
      await new Promise(res => setTimeout(res, 200))
    }
    const XLSX = window.XLSX; const wb = XLSX.utils.book_new()
    const p = pacienteInfo.value; const s = stats.value
    const ws = XLSX.utils.aoa_to_sheet([
      ['FOODLIGHT: REPORTE DE PACIENTE'],
      ['Paciente', p.nombre || '—'],
      ['Período', `${fechaInicioFormateada.value} - ${fechaFinFormateada.value}`],
      [], ['ESTADÍSTICAS'],
      ['Días registrados', s.diasConRegistro],
      ['Promedio kcal/día', s.promedioKcal],
      ['Meta', tdee.value],
      ['Total registros', s.totalEntradas],
      ['% en meta calórica', `${s.cumplimientoMeta}%`],
      [], ['SEMÁFORO'],
      ['Verdes', s.semaforo.verde],
      ['Amarillos', s.semaforo.amarillo],
      ['Rojos', s.semaforo.rojo],
    ])
    XLSX.utils.book_append_sheet(wb, ws, 'Resumen')
    const wsDetalle = XLSX.utils.aoa_to_sheet([
      ['Fecha', 'Tipo', 'Nombre', 'kcal', 'Semáforo'],
      ...s.rawData.map(e => [
        e.fecha,
        { desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena', snack: 'Snack' }[e.tipo_comida] || e.tipo_comida,
        e.origen === 'receta' ? (e.receta_nombre || '') : (e.alimento_nombre || ''),
        e.origen === 'receta' ? (e.receta_kcal || 0) : (e.alimento_kcal || 0),
        e.color_semaforo || '',
      ]),
    ])
    XLSX.utils.book_append_sheet(wb, wsDetalle, 'Detalle')
    XLSX.writeFile(wb, `FoodLight_Paciente_${p.nombre?.replace(/\s/g,'_') || 'reporte'}_${hoy()}.xlsx`)
    showToast('Excel descargado', 'success')
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    generando.value = null
  }
}

watch(() => fechaActual.value, (v) => {
  if (v.inicio && v.fin && pacienteSeleccionado.value) cargarDatos()
}, { deep: true })

onMounted(async () => {
  await cargarPacientes()
  setPeriod('7')
  // Si viene con ?paciente=uuid desde el dashboard
  if (route.query.paciente) {
    pacienteSeleccionado.value = route.query.paciente
    await onCambioPaciente()
  }
})
</script>

