<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab">
      <div class="col g4"><h1>Reportes</h1><p v-if="store.hasProfile && fechaInicioFormateada" class="mut">Del {{ fechaInicioFormateada }} al {{ fechaFinFormateada }}</p></div>
      <div v-if="stats" class="row g12"><button type="button" class="bt sec" :disabled="!!generando" @click="exportarPDF"><Icono :n="generando === 'pdf' ? 'loader-circle' : 'file-text'" :class="{ girar: generando === 'pdf' }" />PDF</button><button type="button" class="bt sec" :disabled="!!generando" @click="exportarExcel"><Icono :n="generando === 'excel' ? 'loader-circle' : 'download'" :class="{ girar: generando === 'excel' }" />Excel</button></div>
    </div>
    <Vacio v-if="!store.hasProfile" icono="user" titulo="Completa tu perfil">Necesitamos tus datos para calcular tu meta.<template #accion><router-link to="/perfil" class="bt pri">Ir a mi perfil</router-link></template></Vacio>
    <template v-else>
      <Segmentos :model-value="config.period" :opciones="periods" nombre="Período" @update:model-value="setPeriod" />
      <div v-if="config.period === 'custom'" class="row g12 wrap"><div class="field"><label for="fi">Desde</label><input id="fi" v-model="config.fechaInicio" type="date" class="inp" :max="config.fechaFin || hoy()" /></div><div class="field"><label for="ff">Hasta</label><input id="ff" v-model="config.fechaFin" type="date" class="inp" :min="config.fechaInicio" :max="hoy()" /></div></div>
      <Vacio v-if="cargando" cargando>Preparando tu reporte...</Vacio>
      <ReporteResumen v-else-if="stats" :stats="stats" :meta="tdee" />
      <Vacio v-else icono="chart-column" titulo="Sin registros en este período">Anota lo que comes en tu diario para ver aquí tu avance.<template #accion><router-link to="/diario" class="bt pri">Ir al diario</router-link></template></Vacio>
    </template>
  </div>
</template>
<script setup>
import { ref, computed, reactive, watch, onMounted } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { supabase } from '@/services/supabase'
import { fechaLocal } from '@/utils/fecha'
import { PADECIMIENTOS } from '@/utils/etiquetas'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Vacio from '@/components/Vacio.vue'
import Segmentos from '@/components/Segmentos.vue'
import ReporteResumen from '@/components/ReporteResumen.vue'

const store = useUserStore()

const toast = reactive({ show: false, message: '', type: 'success' })
function showToast(message, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = message; toast.type = type; toast.show = true }, 50)
}

const nombreUsuario = computed(() => {
  const u = store.authUser
  if (u?.name && u.name.trim()) return u.name.trim()
  const p = store.profile?._raw
  if (p?.nombre && p.nombre.trim()) return p.nombre.trim()
  if (u?.email) return u.email.split('@')[0]
  return '—'
})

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

const fechaActual = computed(() => {
  if (config.period === 'custom') return { inicio: config.fechaInicio, fin: config.fechaFin }
  return getPeriodDates(config.period)
})

function setPeriod(p) {
  config.period = p
  if (p !== 'custom') {
    const d = getPeriodDates(p)
    config.fechaInicio = d.inicio
    config.fechaFin    = d.fin
  }
}

const fmtOpts = { day: 'numeric', month: 'long', year: 'numeric' }
const fechaInicioFormateada = computed(() =>
  fechaActual.value.inicio
    ? new Date(fechaActual.value.inicio + 'T12:00').toLocaleDateString('es-MX', fmtOpts)
    : ''
)
const fechaFinFormateada = computed(() =>
  fechaActual.value.fin
    ? new Date(fechaActual.value.fin + 'T12:00').toLocaleDateString('es-MX', fmtOpts)
    : ''
)

const tdee = computed(() => {
  if (store.profile?.dieta?.kcal_objetivo) return store.profile.dieta.kcal_objetivo
  const p = store.profile
  if (!p?.peso || !p?.estatura || !p?.edad || !p?.sexo) return 2000
  const tmb = p.sexo === 'M'
    ? 10 * p.peso + 6.25 * p.estatura - 5 * p.edad + 5
    : 10 * p.peso + 6.25 * p.estatura - 5 * p.edad - 161
  return Math.round(tmb * parseFloat(p.actividad || 1.375))
})

const stats     = ref(null)
const cargando  = ref(false)
const generando = ref(null)

async function cargarDatos() {
  const { inicio, fin } = fechaActual.value
  if (!inicio || !fin || !store.authUser?.id) return

  cargando.value = true
  stats.value = null

  try {
    const { data, error } = await supabase
      .from('diario_alimenticio')
      .select('*')
      .eq('user_id', store.authUser.id)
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
    totalDias, diasConRegistro, promedioKcal, totalEntradas: data.length,
    cumplimientoMeta, kcalPorDia, fechaLabels,
    macros: { prot: totalProt, carbs: totalCarbs, grasas: totalGrasas },
    semaforo, topAlimentos,
    porTipo: Object.entries(porTipo).map(([k, v]) => ({ tipo: k, kcal: Math.round(v) })),
    rawData: data, porFecha,
  }
}

function r(n) { return Math.round(n * 10) / 10 }


function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) { res(); return }
    const s = document.createElement('script')
    s.src = src; s.onload = res; s.onerror = rej
    document.head.appendChild(s)
  })
}

async function ensureChartJS() {
  if (window.Chart) return
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js')
}

async function ensureJsPDF() {
  if (window.jspdf?.jsPDF) return
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
  await new Promise(res => setTimeout(res, 200))
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')
  await new Promise(res => setTimeout(res, 150))
}

async function renderChartsOffscreen() {
  await ensureChartJS()
  if (!stats.value) return {}
  const { kcalPorDia, fechaLabels, macros, semaforo, porTipo } = stats.value
  const C = window.Chart

  const labelsFecha = fechaLabels.map(f =>
    new Date(f + 'T12:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
  )

  function makeCanvas(w = 800, h = 400) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    return c
  }

  const images = {}

  const cKcal = makeCanvas(800, 320)
  const instKcal = new C(cKcal, {
    type: 'bar',
    data: {
      labels: labelsFecha,
      datasets: [{
        label: 'kcal', data: kcalPorDia,
        backgroundColor: kcalPorDia.map(k =>
          k > tdee.value * 1.1 ? 'rgba(255,71,87,.85)' :
          k > tdee.value * 0.9 ? 'rgba(43,52,103,.85)' :
          'rgba(148,163,184,.6)'
        ),
        borderRadius: 6,
      }, {
        label: 'Meta', data: kcalPorDia.map(() => tdee.value),
        type: 'line', borderColor: 'rgba(43,52,103,.7)',
        borderDash: [6, 4], borderWidth: 2, pointRadius: 0, fill: false,
      }]
    },
    options: { responsive: false, animation: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } }
  })
  images.kcal = cKcal.toDataURL('image/png')
  instKcal.destroy()

  const cMacros = makeCanvas(600, 320)
  const instMacros = new C(cMacros, {
    type: 'bar',
    data: {
      labels: ['Proteína', 'Carbohidratos', 'Grasas'],
      datasets: [{ label: 'g/día promedio', data: [macros.prot, macros.carbs, macros.grasas], backgroundColor: ['rgba(43,52,103,.85)', 'rgba(255,184,0,.85)', 'rgba(255,71,87,.85)'], borderRadius: 8 }]
    },
    options: { responsive: false, animation: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  })
  images.macros = cMacros.toDataURL('image/png')
  instMacros.destroy()

  const totalSem = semaforo.verde + semaforo.amarillo + semaforo.rojo
  if (totalSem > 0) {
    const cSem = makeCanvas(400, 400)
    const instSem = new C(cSem, {
      type: 'doughnut',
      data: { labels: ['Verde', 'Amarillo', 'Rojo'], datasets: [{ data: [semaforo.verde, semaforo.amarillo, semaforo.rojo], backgroundColor: ['#00C896', '#FFB800', '#FF4757'], borderWidth: 0 }] },
      options: { responsive: false, animation: false, plugins: { legend: { display: false } }, cutout: '60%' }
    })
    images.semaforo = cSem.toDataURL('image/png')
    instSem.destroy()
  }

  const cMeals = makeCanvas(600, 280)
  const instMeals = new C(cMeals, {
    type: 'bar',
    data: {
      labels: porTipo.map(t => ({ desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena', snack: 'Snack' }[t.tipo])),
      datasets: [{ label: 'kcal totales', data: porTipo.map(t => t.kcal), backgroundColor: ['rgba(43,52,103,.85)', 'rgba(255,184,0,.85)', 'rgba(43,52,103,.85)', 'rgba(255,71,87,.85)'], borderRadius: 8 }]
    },
    options: { responsive: false, animation: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  })
  images.meals = cMeals.toDataURL('image/png')
  instMeals.destroy()

  return images
}

async function exportarPDF() {
  if (!stats.value) { showToast('Sin datos para exportar', 'warning'); return }
  generando.value = 'pdf'
  showToast('Generando PDF...', 'loading')
  try {
    await ensureJsPDF()

    const { jsPDF } = window.jspdf
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

    if (typeof doc.autoTable !== 'function') {
      throw new Error('El plugin autoTable no se cargó correctamente. Intenta de nuevo.')
    }

    const imgs = await renderChartsOffscreen()

    const W = doc.internal.pageSize.getWidth()
    let y = 0

    doc.setFillColor(43, 52, 103)
    doc.rect(0, 0, W, 38, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(20)
    doc.text('FoodLight: reporte nutricional', 14, 15)
    doc.setFontSize(10); doc.setFont('helvetica', 'normal')
    doc.text(`Periodo: ${fechaInicioFormateada.value} - ${fechaFinFormateada.value}`, 14, 24)
    doc.text(`Generado: ${new Date().toLocaleDateString('es-MX', { dateStyle: 'long' })}`, 14, 31)
    y = 44

    const p    = store.profile || {}
    const user = store.authUser || {}
    const condActivas = Object.entries(p.condiciones || {})
      .filter(([, v]) => v)
      .map(([k]) => (PADECIMIENTOS[k]?.nombre || k))
      .join(', ') || 'Ninguna'

    doc.setTextColor(30, 41, 59); doc.setFont('helvetica', 'bold'); doc.setFontSize(13)
    doc.text('Datos del usuario', 14, y); y += 6
    doc.autoTable({
      startY: y,
      body: [
        ['Nombre',  nombreUsuario.value,               'Correo',        user.email || '—'],
        ['Edad',    p.edad ? `${p.edad} años` : '—',  'Sexo',          p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : '—'],
        ['Peso',    p.peso ? `${p.peso} kg` : '—',    'Estatura',      p.estatura ? `${p.estatura} cm` : '—'],
        ['Meta diaria',    `${tdee.value} kcal/día`,          'Padecimientos', condActivas],
      ],
      theme: 'plain', styles: { fontSize: 10, cellPadding: 2 },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [71, 85, 105], cellWidth: 28 },
        1: { cellWidth: 52 },
        2: { fontStyle: 'bold', textColor: [71, 85, 105], cellWidth: 32 },
        3: { cellWidth: 52 },
      },
      margin: { left: 14, right: 14 },
    })
    y = doc.lastAutoTable.finalY + 10

    const s = stats.value
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13)
    doc.text('Resumen estadistico', 14, y); y += 6
    doc.autoTable({
      startY: y,
      head: [['Metrica', 'Valor', 'Referencia']],
      body: [
        ['Dias con registro',     `${s.diasConRegistro} de ${s.totalDias}`, `${Math.round(s.diasConRegistro / s.totalDias * 100)}% del periodo`],
        ['Promedio kcal/dia',     `${s.promedioKcal} kcal`,                  `Meta: ${tdee.value} kcal`],
        ['Total de registros',    `${s.totalEntradas}`,                       ''],
        ['Dias en meta calorica', `${s.cumplimientoMeta}%`,                   '+/-10% de la meta'],
        ['Alimentos verdes',      `${s.semaforo.verde}`,                      `${Math.round(s.semaforo.verde / Math.max(1, s.semaforo.verde + s.semaforo.amarillo + s.semaforo.rojo) * 100)}% del total`],
        ['Alimentos amarillos',   `${s.semaforo.amarillo}`,                   ''],
        ['Alimentos rojos',       `${s.semaforo.rojo}`,                       ''],
      ],
      headStyles: { fillColor: [43, 52, 103], textColor: 255 },
      styles: { fontSize: 10 }, margin: { left: 14, right: 14 },
    })
    y = doc.lastAutoTable.finalY + 10

    doc.setFont('helvetica', 'bold'); doc.setFontSize(13)
    doc.text('Macronutrientes promedio por dia', 14, y); y += 6
    doc.autoTable({
      startY: y,
      head: [['Macronutriente', 'Promedio/dia']],
      body: [
        ['Proteina',      `${s.macros.prot} g`],
        ['Carbohidratos', `${s.macros.carbs} g`],
        ['Grasas',        `${s.macros.grasas} g`],
      ],
      headStyles: { fillColor: [43, 52, 103], textColor: 255 },
      styles: { fontSize: 10 }, margin: { left: 14, right: 14 },
    })

    if (imgs.kcal) {
      doc.addPage()
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(30, 41, 59)
      doc.text('Calorías por día', 14, 20)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(100, 116, 139)
      doc.text(`Meta: ${tdee.value} kcal/día  ·  Azul = en meta  ·  Gris = abajo de la meta  ·  Rojo = exceso`, 14, 28)
      doc.addImage(imgs.kcal, 'PNG', 14, 36, W - 28, 120)
    }

    if (imgs.macros) {
      doc.addPage()
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(30, 41, 59)
      doc.text('Macronutrientes promedio por día', 14, 20)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(100, 116, 139)
      doc.text('Gramos promedio consumidos por día durante el período', 14, 28)
      doc.addImage(imgs.macros, 'PNG', 14, 36, W - 28, 120)
    }

    if (imgs.semaforo) {
      doc.addPage()
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(30, 41, 59)
      doc.text('Distribución semáforo', 14, 20)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(100, 116, 139)
      doc.text(`Total: ${s.semaforo.verde + s.semaforo.amarillo + s.semaforo.rojo}  ·  Verde: ${s.semaforo.verde}  ·  Amarillo: ${s.semaforo.amarillo}  ·  Rojo: ${s.semaforo.rojo}`, 14, 28)
      const cx = (W - 28) / 2
      doc.addImage(imgs.semaforo, 'PNG', 14 + cx / 2, 36, cx, cx)
    }

    if (imgs.meals) {
      doc.addPage()
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(30, 41, 59)
      doc.text('Calorías por tipo de comida', 14, 20)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(100, 116, 139)
      doc.text('Total de kilocalorías acumuladas por categoría durante el período', 14, 28)
      doc.addImage(imgs.meals, 'PNG', 14, 36, W - 28, 120)
    }

    y = 14
    if (s.topAlimentos.length) {
      doc.addPage()
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(30, 41, 59)
      doc.text('Alimentos mas consumidos', 14, y); y += 6
      doc.autoTable({
        startY: y,
        head: [['#', 'Alimento', 'Veces', 'Semaforo']],
        body: s.topAlimentos.map((a, i) => [
          i + 1, a.nombre, a.count,
          { verde: 'Verde', amarillo: 'Amarillo', rojo: 'Rojo' }[a.color] || a.color,
        ]),
        headStyles: { fillColor: [43, 52, 103], textColor: 255 },
        styles: { fontSize: 10 }, margin: { left: 14, right: 14 },
      })
      y = doc.lastAutoTable.finalY + 10

      doc.setFont('helvetica', 'bold'); doc.setFontSize(13)
      doc.text('Calorias por tipo de comida', 14, y); y += 6
      doc.autoTable({
        startY: y,
        head: [['Tipo de comida', 'kcal totales en el periodo']],
        body: s.porTipo.map(t => [
          { desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena', snack: 'Snack' }[t.tipo],
          `${t.kcal.toLocaleString()} kcal`,
        ]),
        headStyles: { fillColor: [43, 52, 103], textColor: 255 },
        styles: { fontSize: 10 }, margin: { left: 14, right: 14 },
      })
    }

    const pageCount = doc.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(148, 163, 184)
      doc.text(`FoodLight · Reporte generado automaticamente · Pagina ${i} de ${pageCount}`, 14, 290)
    }

    doc.save(`FoodLight_Reporte_${config.period}_${hoy()}.pdf`)
    showToast('PDF descargado', 'success')
  } catch (e) {
    console.error(e)
    showToast('Error al generar PDF: ' + e.message, 'error')
  } finally {
    generando.value = null
  }
}

async function exportarExcel() {
  if (!stats.value) { showToast('Sin datos para exportar', 'warning'); return }
  generando.value = 'excel'
  showToast('Generando Excel...', 'loading')
  try {
    if (!window.XLSX) {
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js')
      await new Promise(res => setTimeout(res, 200))
    }
    const XLSX = window.XLSX
    const wb   = XLSX.utils.book_new()
    const s    = stats.value
    const p    = store.profile || {}
    const user = store.authUser || {}

    const condActivas = Object.entries(p.condiciones || {})
      .filter(([, v]) => v)
      .map(([k]) => (PADECIMIENTOS[k]?.nombre || k))
      .join(', ') || 'Ninguna'

    const wsResumen = XLSX.utils.aoa_to_sheet([
      ['FOODLIGHT: REPORTE NUTRICIONAL'],
      [],
      ['PERIODO', `${fechaInicioFormateada.value} - ${fechaFinFormateada.value}`],
      ['Generado', new Date().toLocaleDateString('es-MX')],
      [],
      ['DATOS DEL USUARIO'],
      ['Nombre',        nombreUsuario.value],
      ['Correo',        user.email || '—'],
      ['Edad',          p.edad ? `${p.edad} años` : '—'],
      ['Sexo',          p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : '—'],
      ['Peso',          p.peso ? `${p.peso} kg` : '—'],
      ['Estatura',      p.estatura ? `${p.estatura} cm` : '—'],
      ['Meta diaria',          `${tdee.value} kcal/dia`],
      ['Padecimientos', condActivas],
      [],
      ['ESTADISTICAS'],
      ['Dias en el periodo',      s.totalDias],
      ['Dias con registro',       s.diasConRegistro],
      ['% cobertura',             `${Math.round(s.diasConRegistro / s.totalDias * 100)}%`],
      ['Promedio kcal/dia',       s.promedioKcal],
      ['Meta kcal/día',    tdee.value],
      ['Diferencia promedio',     s.promedioKcal - tdee.value],
      ['Total registros',         s.totalEntradas],
      ['% dias en meta (+/-10%)', `${s.cumplimientoMeta}%`],
      [],
      ['SEMAFORO'],
      ['Verdes',    s.semaforo.verde],
      ['Amarillos', s.semaforo.amarillo],
      ['Rojos',     s.semaforo.rojo],
      [],
      ['MACROS PROMEDIO/DIA'],
      ['Proteina (g)',      s.macros.prot],
      ['Carbohidratos (g)', s.macros.carbs],
      ['Grasas (g)',        s.macros.grasas],
      [],
      ['CALORIAS POR TIPO DE COMIDA'],
      ...s.porTipo.map(t => [
        { desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena', snack: 'Snack' }[t.tipo],
        t.kcal,
      ]),
    ])
    wsResumen['!cols'] = [{ wch: 28 }, { wch: 30 }]
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen')

    const wsKcal = XLSX.utils.aoa_to_sheet([
      ['Fecha', 'kcal consumidas', 'Meta', 'Diferencia', 'Estado'],
      ...s.fechaLabels.map((f, i) => {
        const k = s.kcalPorDia[i]
        const diff = k - tdee.value
        const estado = k === 0 ? 'Sin registro' : diff > tdee.value * 0.1 ? 'Exceso' : diff < -tdee.value * 0.1 ? 'Deficit' : 'En meta'
        return [f, k, tdee.value, diff, estado]
      }),
    ])
    wsKcal['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 14 }]
    XLSX.utils.book_append_sheet(wb, wsKcal, 'Calorias por dia')

    const wsTop = XLSX.utils.aoa_to_sheet([
      ['#', 'Alimento', 'Veces consumido', 'Semaforo'],
      ...s.topAlimentos.map((a, i) => [i + 1, a.nombre, a.count, { verde: 'Verde', amarillo: 'Amarillo', rojo: 'Rojo' }[a.color] || a.color]),
    ])
    wsTop['!cols'] = [{ wch: 5 }, { wch: 35 }, { wch: 18 }, { wch: 12 }]
    XLSX.utils.book_append_sheet(wb, wsTop, 'Top alimentos')

    const wsDetalle = XLSX.utils.aoa_to_sheet([
      ['Fecha', 'Tipo comida', 'Origen', 'Nombre', 'kcal', 'Proteina g', 'Carbos g', 'Grasas g', 'Fibra g', 'Sodio mg', 'Semaforo'],
      ...s.rawData.map(e => [
        e.fecha,
        { desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena', snack: 'Snack' }[e.tipo_comida] || e.tipo_comida,
        e.origen === 'receta' ? 'Receta' : 'Alimento',
        e.origen === 'receta' ? (e.receta_nombre || '') : (e.alimento_nombre || ''),
        e.origen === 'receta' ? (e.receta_kcal || 0) : (e.alimento_kcal || 0),
        e.alimento_prot || 0, e.alimento_carbs || 0, e.alimento_grasas || 0,
        e.alimento_fibra || 0, e.alimento_sodio || 0,
        { verde: 'Verde', amarillo: 'Amarillo', rojo: 'Rojo' }[e.color_semaforo] || (e.color_semaforo || ''),
      ]),
    ])
    wsDetalle['!cols'] = [
      { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 35 },
      { wch: 8 }, { wch: 11 }, { wch: 10 }, { wch: 10 }, { wch: 9 }, { wch: 11 }, { wch: 12 },
    ]
    XLSX.utils.book_append_sheet(wb, wsDetalle, 'Detalle completo')

    XLSX.writeFile(wb, `FoodLight_Reporte_${config.period}_${hoy()}.xlsx`)
    showToast('Excel descargado', 'success')
  } catch (e) {
    console.error(e)
    showToast('Error al generar Excel: ' + e.message, 'error')
  } finally {
    generando.value = null
  }
}

watch(() => fechaActual.value, (v) => {
  if (v.inicio && v.fin) cargarDatos()
}, { deep: true })

onMounted(() => {
  setPeriod('7')
  cargarDatos()
})
</script>

