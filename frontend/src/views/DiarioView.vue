<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab">
      <div class="col g4"><h1>Diario</h1><p class="mut fecha">{{ fechaFormateada }}</p></div>
      <div class="row g8">
        <button type="button" class="ib marco" aria-label="Día anterior" @click="irDia(-1)"><Icono n="chevron-left" /></button>
        <button type="button" class="bt sec" :disabled="esHoy" @click="irHoy">Hoy</button>
        <button type="button" class="ib marco" aria-label="Día siguiente" :disabled="esHoy" @click="irDia(1)"><Icono n="chevron-right" /></button>
      </div>
    </div>

    <Vacio v-if="!store.hasProfile" icono="user" titulo="Completa tu perfil">
      Necesitamos tus datos y padecimientos para calcular tu meta y revisar tu diario.
      <template #accion><router-link to="/perfil" class="bt pri">Ir a mi perfil</router-link></template>
    </Vacio>

    <div v-else class="dos">
      <div class="col g16 comidas">
        <section v-for="m in COMIDAS" :key="m.key" class="pn np">
          <div class="hd">
            <h2 class="row g12"><Icono :n="m.icono" :s="22" class="bc" />{{ m.label }}</h2>
            <span class="row g12"><span class="mut">{{ num(kcalPorTipo[m.key]) }} kcal</span><button type="button" class="bt sec sm" :aria-label="'Agregar a ' + m.label" @click="abrirModal(m.key)"><Icono n="plus" :s="18" />Agregar</button></span>
          </div>
          <Entrada v-for="e in entradasPorTipo[m.key]" :key="e.id" :e="e" class="linea">
            <template v-if="e.origen === 'alimento'">{{ num(e.cantidad_g) }} {{ getUnidad(e.alimento_nombre) }}</template>
            <template v-else>{{ num(e.receta_porciones) }} {{ e.receta_porciones == 1 ? 'porción' : 'porciones' }}</template>
            <template #accion><button type="button" class="ib" :aria-label="'Eliminar ' + (e.receta_nombre || e.alimento_nombre)" @click="eliminarEntrada(e.id)"><Icono n="trash-2" /></button></template>
          </Entrada>
          <p v-if="!entradasPorTipo[m.key]?.length" class="li mut linea">Sin registros</p>
        </section>
      </div>

      <aside class="col g16 resumen">
        <section class="pn">
          <h2>Resumen del día</h2>
          <div class="col g8">
            <div class="row g8 base"><span class="num">{{ num(totales.kcal) }}</span><span class="mut">de {{ num(tdee) }} kcal</span></div>
            <div class="prog"><div :class="{ pasado: pctKcal > 110 }" :style="{ width: Math.min(100, pctKcal) + '%' }"></div></div>
            <span class="s mut">{{ restoKcal }}<template v-if="store.profile?.dieta"> · {{ store.profile.dieta.nombre }}</template></span>
          </div>
          <hr class="hr" />
          <div v-for="m in macros" :key="m.key" class="col g6">
            <div class="row btw"><span>{{ m.label }}</span><span class="mut"><b class="tinta">{{ num(totales[m.key]) }}</b> de {{ num(m.max) }} g</span></div>
            <div class="prog fina"><div :style="{ width: m.pct + '%' }"></div></div>
          </div>
          <div v-for="x in metricasExtra" :key="x.key" class="row btw"><span class="row g8"><Icono :n="x.icon" class="bc" />{{ x.label }}</span><span class="row g8"><b>{{ num(totales[x.key]) }} {{ x.unit }}</b><Forma :color="x.level" :s="18" /></span></div>
          <hr class="hr" />
          <div class="col g8"><div class="row btw"><b>Semáforo del día</b><Mezcla :valor="totales" :barra="false" /></div><Mezcla :valor="totales" :conteo="false" /></div>
        </section>
        <div v-for="a in alertas" :key="a.key" class="aviso" :class="a.tipo === 'peligro' ? 't-rojo' : 't-amarillo'" role="status"><Icono n="triangle-alert" /><span>{{ a.mensaje }}</span></div>
      </aside>
    </div>

    <Hoja :abierta="modal.open" :titulo="'Agregar a ' + comida(modal.tipo).label" @cerrar="cerrarModal">
      <Segmentos :model-value="modal.origen" :opciones="[{ key: 'alimento', label: 'Alimento' }, { key: 'receta', label: 'Receta' }]" nombre="Qué quieres agregar" @update:model-value="switchOrigen" />
      <Buscador v-model="modal.busqueda" :texto="modal.origen === 'alimento' ? 'Buscar alimento' : 'Buscar receta'" @update:model-value="modal.origen === 'alimento' ? buscarAlimentos() : buscarRecetas()" />

      <div v-if="modal.origen === 'alimento' && modal.resultados.length" class="pn np lista">
        <button v-for="a in modal.resultados" :key="a.id" type="button" class="li" :class="{ sel: modal.seleccionado?.id === a.id }" :aria-pressed="modal.seleccionado?.id === a.id" @click="seleccionarAlimento(a)">
          <Forma :color="colorAlimento(a)" /><span class="fx col"><b>{{ a.nombre }}</b><span class="s mut">{{ a.grupo_nombre }}</span></span><span class="s">{{ num(a.energia_kcal) }} kcal</span>
        </button>
      </div>
      <template v-else-if="modal.origen === 'receta'">
        <p v-if="modal.cargandoRecetas" class="row g8 mut"><Icono n="loader-circle" class="girar" />Buscando recetas...</p>
        <template v-else-if="recetasModal.length">
          <b v-if="!modal.busqueda.trim()" class="row g8"><Icono n="heart" :s="18" class="bc" />Tus favoritas</b>
          <div class="pn np lista">
            <button v-for="r in recetasModal" :key="r.id" type="button" class="li" :class="{ sel: modal.seleccionado?.id === r.id }" :aria-pressed="modal.seleccionado?.id === r.id" @click="seleccionarReceta(r)">
              <Forma :color="colorReceta(r)" /><span class="fx col"><b>{{ r.nombre }}</b><span class="s mut">{{ comida(r.tipo_comida).label }}</span></span><Icono v-if="favoritosIds.has(r.id)" n="heart" :s="16" class="bc" /><span class="s">{{ r._kcalPorPorcion != null ? num(r._kcalPorPorcion) + ' kcal' : r.tiempo_min + ' min' }}</span>
            </button>
          </div>
        </template>
      </template>
      <p v-if="sinResultados" class="mut">{{ sinResultados }}</p>

      <div v-if="modal.seleccionado" class="row g16 btw cuanto">
        <div class="field">
          <label for="cuanto">{{ modal.origen === 'alimento' ? `Cantidad (${modal.seleccionado.unidad || 'g'})` : 'Porciones' }}</label>
          <input v-if="modal.origen === 'alimento'" id="cuanto" v-model.number="modal.cantidad" type="number" min="0.1" step="any" class="inp" />
          <input v-else id="cuanto" v-model.number="modal.porciones" type="number" min="0.5" step="0.5" class="inp" @change="modal.porciones = Math.max(0.5, modal.porciones || 0.5)" />
        </div>
        <span v-if="modal.origen === 'receta' && kcalPreviewReceta === '?'" class="s mut fx">No pudimos calcular sus calorías. Se guardará sin ese dato.</span>
        <Dato v-else titulo="Aproximadamente">{{ num(modal.origen === 'alimento' ? kcalPreview : kcalPreviewReceta) }} kcal</Dato>
      </div>
      <button type="button" class="bt pri" :disabled="!modal.seleccionado || guardando" @click="guardarEntrada"><Icono v-if="guardando" n="loader-circle" class="girar" />{{ guardando ? 'Guardando...' : 'Agregar al diario' }}</button>
    </Hoja>

    <Hoja :abierta="confirmModal.show" :titulo="confirmModal.titulo" chica @cerrar="cancelarConfirmacion">
      <div class="aviso t-rojo"><Icono n="triangle-alert" /><span>{{ confirmModal.mensaje }}</span></div>
      <div class="row g12 end"><button type="button" class="bt sec" @click="cancelarConfirmacion">Cancelar</button><button type="button" class="bt del" @click="confirmarAccion">Agregar de todos modos</button></div>
    </Hoja>
  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, watch } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { useFoodData } from '@/composables/useFoodData'
import { supabase } from '@/services/supabase'
import { COMIDAS, comida, num } from '@/utils/etiquetas'
import { porciones } from '@/utils/nutricion'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Forma from '@/components/Forma.vue'
import Mezcla from '@/components/Mezcla.vue'
import Hoja from '@/components/Hoja.vue'
import Vacio from '@/components/Vacio.vue'
import Dato from '@/components/Dato.vue'
import Entrada from '@/components/Entrada.vue'
import Buscador from '@/components/Buscador.vue'
import Segmentos from '@/components/Segmentos.vue'

const store = useUserStore()
const { getAlimentos, clasificarAlimento } = useFoodData()

// ── Fecha ──────────────────────────────────────────────────────────────────
const fechaActual = ref(hoy())
const entradas    = ref([])
const guardando   = ref(false)
const toast       = reactive({ show: false, message: '', type: 'success' })

// Mapa de alimentos y favoritas cargados al montar
const alimentoMap  = ref(new Map())       // por nombre: el diario guarda el nombre
const alimentoPorId = ref(new Map())      // por id: así los guardan las recetas
const favoritosIds = ref(new Set())       // IDs de recetas favoritas del usuario
const favoritasData = ref([])             // Datos completos de recetas favoritas (para el modal)

function hoy() {
  const d  = new Date()
  const yy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}
function irDia(delta) {
  const d = new Date(fechaActual.value + 'T12:00:00')
  d.setDate(d.getDate() + delta)
  fechaActual.value = d.toISOString().split('T')[0]
}
function irHoy() { fechaActual.value = hoy() }
const esHoy = computed(() => fechaActual.value === hoy())
const fechaFormateada = computed(() =>
  new Date(fechaActual.value + 'T12:00:00')
    .toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
)

// ── TDEE / Meta de dieta ────────────────────────────────────────────────────
const tdee = computed(() => {
  const dieta = store.profile?.dieta
  if (dieta?.kcal_objetivo) return dieta.kcal_objetivo
  const p = store.profile
  if (!p?.peso || !p?.estatura || !p?.edad || !p?.sexo) return 2000
  const tmb = p.sexo === 'M'
    ? 10 * p.peso + 6.25 * p.estatura - 5 * p.edad + 5
    : 10 * p.peso + 6.25 * p.estatura - 5 * p.edad - 161
  return Math.round(tmb * parseFloat(p.actividad || 1.375))
})
const condiciones = computed(() => store.profile?.condiciones || {})
const userId      = computed(() => store.authUser?.id)

// ── Normalizar ──────────────────────────────────────────────────────────────
function normalizar(str) {
  if (!str) return ''
  return str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
}
function parseCantidadSugerida(str) {
  if (str == null) return NaN
  const s = String(str).trim()
  if (!s) return NaN
  const parts = s.split('/')
  if (parts.length === 2) {
    const num = parseFloat(parts[0])
    const den = parseFloat(parts[1])
    if (den) return num / den
  }
  return parseFloat(s)
}
function getUnidad(nombre) {
  const a = alimentoMap.value.get(normalizar(nombre))
  return a?.unidad || 'g'
}

// ── Cargar mapa de alimentos ────────────────────────────────────────────────
async function ensureAlimentoMap() {
  if (alimentoMap.value.size > 0) return
  const data = await getAlimentos()
  alimentoMap.value = new Map(data.map(a => [normalizar(a.nombre), a]))
  alimentoPorId.value = new Map(data.map(a => [a.id, a]))
}

// ── Cargar favoritas del usuario (con datos completos para el modal) ─────────
async function loadFavoritos() {
  if (!userId.value) return
  const { data } = await supabase
    .from('favoritos_recetas')
    .select('receta_id, recetas(*)')
    .eq('usuario_id', userId.value)
  const rows = data || []
  favoritosIds.value = new Set(rows.map(f => f.receta_id))

  // Enriquecer con nutrición y color para el modal
  const recetasBase = rows.map(f => f.recetas).filter(Boolean)
  const ids = recetasBase.map(r => r.id)

  if (!ids.length) { favoritasData.value = []; return }

  // Ingredientes de las favoritas
  const { data: ingsData } = await supabase
    .from('receta_ingredientes')
    .select('receta_id, cantidad, alimento_id, notas')
    .in('receta_id', ids)

  const ingPorReceta = {}
  for (const ing of ingsData || []) {
    if (!ingPorReceta[ing.receta_id]) ingPorReceta[ing.receta_id] = []
    ingPorReceta[ing.receta_id].push(ing)
  }

  // Calcular kcal por porción para cada favorita
  const enriquecidas = await Promise.all(recetasBase.map(async rec => {
    const nutricion = await calcularNutricionReceta(rec.id)
    return {
      ...rec,
      _ingredientes:   ingPorReceta[rec.id] || [],
      _kcalPorPorcion: nutricion ? Math.round(nutricion.kcal / (rec.porciones || 1)) : null,
      _kcalTotal:      nutricion ? Math.round(nutricion.kcal) : null,
      _nutricionTotal: nutricion,
    }
  }))
  favoritasData.value = enriquecidas
}

// ── Recetas que muestra el modal: favoritas hasta que se busca algo ─────────
const recetasModal = computed(() => modal.busqueda.trim() ? modal.resultadosRecetas : favoritasData.value)
const sinResultados = computed(() => {
  const q = modal.busqueda.trim()
  if (modal.origen === 'alimento') return q.length > 1 && !modal.resultados.length ? 'Sin resultados' : ''
  if (modal.cargandoRecetas || recetasModal.value.length) return ''
  return q ? 'Sin resultados' : 'Escribe el nombre de una receta para buscarla.'
})

const entradasPorTipo = computed(() => {
  const m = {}
  for (const meal of COMIDAS)
    m[meal.key] = entradas.value.filter(e => e.tipo_comida === meal.key)
  return m
})

const kcalPorTipo = computed(() => {
  const m = {}
  for (const meal of COMIDAS) {
    m[meal.key] = Math.round(
      (entradasPorTipo.value[meal.key] || []).reduce((acc, e) =>
        acc + parseFloat(e.origen === 'receta' ? (e.receta_kcal || 0) : (e.alimento_kcal || 0)), 0)
    )
  }
  return m
})

const totales = computed(() => {
  const t = { kcal:0, prot:0, carbs:0, grasas:0, fibra:0, sodio:0, azucar:0, verde:0, amarillo:0, rojo:0 }
  for (const e of entradas.value) {
    t.kcal   += parseFloat(e.origen === 'receta' ? (e.receta_kcal || 0) : (e.alimento_kcal || 0))
    t.prot   += parseFloat(e.alimento_prot   || 0)
    t.carbs  += parseFloat(e.alimento_carbs  || 0)
    t.grasas += parseFloat(e.alimento_grasas || 0)
    t.fibra  += parseFloat(e.alimento_fibra  || 0)
    t.sodio  += parseFloat(e.alimento_sodio  || 0)
    t.azucar += parseFloat(e.alimento_azucar || 0)
    if (e.color_semaforo && ['verde','amarillo','rojo'].includes(e.color_semaforo))
      t[e.color_semaforo]++
  }
  for (const k of Object.keys(t))
    if (!['verde','amarillo','rojo'].includes(k)) t[k] = Math.round(t[k] * 10) / 10
  return t
})

const pctKcal   = computed(() => Math.round((totales.value.kcal / tdee.value) * 100))
const restoKcal = computed(() => {
  const diff = Math.round(tdee.value - totales.value.kcal)
  return diff >= 0 ? `Te quedan ${num(diff)} kcal` : `Te pasaste por ${num(-diff)} kcal`
})

const macros = computed(() => {
  const dieta = store.profile?.dieta
  const defs = [
    { key: 'prot',   label: 'Proteína', max: dieta?.prot_g   || 150 },
    { key: 'carbs',  label: 'Carbohidratos', max: dieta?.carbs_g  || 300 },
    { key: 'grasas', label: 'Grasas',   max: dieta?.grasas_g || 80  },
  ]
  return defs.map(m => ({
    ...m,
    pct: Math.min(100, Math.round((totales.value[m.key] / m.max) * 100)),
  }))
})

const metricasExtra = computed(() => {
  const ex = []
  if (condiciones.value.hipertension) {
    const sodio = totales.value.sodio
    ex.push({ key: 'sodio', icon: 'heart-pulse', label: 'Sodio', unit: 'mg',
      level: sodio > 2000 ? 'rojo' : sodio > 1500 ? 'amarillo' : 'verde' })
  }
  if (condiciones.value.diabetes_t2) {
    const azucar = totales.value.azucar
    ex.push({ key: 'azucar', icon: 'droplet', label: 'Azúcar', unit: 'g',
      level: azucar > 50 ? 'rojo' : azucar > 25 ? 'amarillo' : 'verde' })
  }
  return ex
})

// ── Alertas de metas ──────────────────────────────────────────────────────
const alertas = computed(() => {
  const arr = []
  const pct = pctKcal.value
  if (pct >= 100) {
    arr.push({ key: 'kcal', tipo: pct > 110 ? 'peligro' : 'aviso', mensaje: pct > 110 ? 'Te pasaste de tu meta de calorías.' : 'Llegaste a tu meta de calorías del día.' })
  } else if (pct >= 90) {
    arr.push({ key: 'kcal', tipo: 'aviso', mensaje: 'Estás cerca de tu meta de calorías.' })
  }
  for (const m of macros.value) {
    const val = totales.value[m.key]
    const meta = m.max
    if (val >= meta) {
      arr.push({ key: m.key, tipo: 'aviso', mensaje: `Meta de ${m.label.toLowerCase()} alcanzada (${num(val)} g / ${num(meta)} g).` })
    }
  }
  if (condiciones.value.hipertension) {
    const sodio = totales.value.sodio
    if (sodio > 2000) {
      arr.push({ key: 'sodio-rojo', tipo: 'peligro', mensaje: `Alto consumo de sodio (${num(sodio)} mg). Límite recomendado por NOM-030: 2,000 mg/día.` })
    } else if (sodio > 1500) {
      arr.push({ key: 'sodio-amarillo', tipo: 'aviso', mensaje: `Consumo moderado de sodio (${num(sodio)} mg). Procura no exceder 2,000 mg/día.` })
    }
  }
  if (condiciones.value.diabetes_t2) {
    const azucar = totales.value.azucar
    if (azucar > 50) {
      arr.push({ key: 'azucar-rojo', tipo: 'peligro', mensaje: `Alto consumo de azúcar (${num(azucar)} g). Límite recomendado para diabetes: < 50 g/día (NOM-015).` })
    } else if (azucar > 25) {
      arr.push({ key: 'azucar-amarillo', tipo: 'aviso', mensaje: `Consumo moderado de azúcar (${num(azucar)} g). Procura no exceder 50 g/día.` })
    }
  }
  if (condiciones.value.obesidad || condiciones.value.sobrepeso) {
    const grasas = totales.value.grasas
    if (grasas > 65) {
      arr.push({ key: 'grasas-rojo', tipo: 'peligro', mensaje: `Alto consumo de grasas (${num(grasas)} g). Recomendación: < 65 g/día (NOM-051).` })
    } else if (grasas > 45) {
      arr.push({ key: 'grasas-amarillo', tipo: 'aviso', mensaje: `Consumo moderado de grasas (${num(grasas)} g). Procura no exceder 65 g/día.` })
    }
  }
  return arr
})

// ── Confirmación para alimentos rojos / gluten ────────────────────────────
const confirmModal = reactive({ show: false, titulo: '', mensaje: '' })

function pedirConfirmacion(titulo, mensaje) { Object.assign(confirmModal, { show: true, titulo, mensaje }) }
function cancelarConfirmacion() { confirmModal.show = false }
function confirmarAccion() {
  confirmModal.show = false
  ejecutarGuardado()
}

// ── Color semáforo alimento ─────────────────────────────────────────────────
function colorAlimento(a) {
  return clasificarAlimento(a, condiciones.value)
}

// ── Color semáforo receta (peor ingrediente) ────────────────────────────────
function colorReceta(receta) {
  const ings = receta._ingredientes || []
  const evaluar = (color) => ings.some(ing => {
    const a = alimentoPorId.value.get(ing.alimento_id)
    return a && clasificarAlimento(a, condiciones.value) === color
  })
  if (evaluar('rojo'))     return 'rojo'
  if (evaluar('amarillo')) return 'amarillo'
  return 'verde'
}

// ── Modal ────────────────────────────────────────────────────────────────────
const modal = reactive({
  open: false, tipo: 'desayuno', origen: 'alimento',
  busqueda: '', resultados: [], resultadosRecetas: [],
  cargandoRecetas: false, seleccionado: null,
  cantidad: 100, porciones: 1,
})

function abrirModal(tipo) {
  Object.assign(modal, {
    open: true, tipo, origen: 'alimento',
    busqueda: '', resultados: [], resultadosRecetas: [],
    cargandoRecetas: false, seleccionado: null,
    cantidad: 100, porciones: 1,
  })
}
function cerrarModal() { modal.open = false }
function switchOrigen(o) {
  modal.origen = o
  modal.busqueda = ''
  modal.resultados = []
  modal.resultadosRecetas = []
  modal.seleccionado = null
  modal.cargandoRecetas = false
}

// ── Búsqueda alimentos ───────────────────────────────────────────────────────
let alimentoTimer = null
function buscarAlimentos() {
  clearTimeout(alimentoTimer)
  alimentoTimer = setTimeout(async () => {
    const q = modal.busqueda.trim()
    if (q.length < 2) { modal.resultados = []; return }
    const { data } = await supabase
      .from('alimentos')
      .select('*, grupos_alimentos(nombre)')
      .ilike('nombre', `%${q}%`)
      .order('nombre')
      .limit(10)
    modal.resultados = (data || []).map(a => ({
      ...a, grupo_nombre: a.grupos_alimentos?.nombre || 'Otro'
    }))
  }, 200)
}

// ── Nutrición de receta via JOIN ─────────────────────────────────────────────
async function calcularNutricionReceta(recetaId) {
  const { data: ings, error } = await supabase
    .from('receta_ingredientes')
    .select(`
      cantidad, unidad,
      alimentos ( cantidad_sugerida, unidad, energia_kcal, proteina_g, lipidos_g, hidratos_carbono_g,
                  fibra_g, sodio_mg, azucar_g, peso_neto_g )
    `)
    .eq('receta_id', recetaId)

  if (error || !ings?.length) return null
  const tot = { kcal:0, prot:0, carbs:0, grasas:0, fibra:0, sodio:0, azucar:0 }
  let encontrados = 0
  for (const ing of ings) {
    const a = ing.alimentos; if (!a) continue
    encontrados++
    const f = porciones(a, ing.cantidad, ing.unidad)
    tot.kcal   += (parseFloat(a.energia_kcal)       || 0) * f
    tot.prot   += (parseFloat(a.proteina_g)         || 0) * f
    tot.carbs  += (parseFloat(a.hidratos_carbono_g) || 0) * f
    tot.grasas += (parseFloat(a.lipidos_g)          || 0) * f
    tot.fibra  += (parseFloat(a.fibra_g)            || 0) * f
    tot.sodio  += (parseFloat(a.sodio_mg)           || 0) * f
    tot.azucar += (parseFloat(a.azucar_g)           || 0) * f
  }
  if (!encontrados) return null
  for (const k of Object.keys(tot)) tot[k] = Math.round(tot[k] * 10) / 10
  return tot
}

// ── Búsqueda recetas (buscador manual) ──────────────────────────────────────
let recetaTimer = null
async function buscarRecetas() {
  const q = modal.busqueda.trim()
  if (!q) { modal.resultadosRecetas = []; return }
  clearTimeout(recetaTimer)
  recetaTimer = setTimeout(async () => {
    modal.cargandoRecetas = true
    modal.resultadosRecetas = []
    try {
      await ensureAlimentoMap()

      const { data, error } = await supabase
        .from('recetas')
        .select('id, nombre, tiempo_min, porciones, tipo_comida')
        .ilike('nombre', `%${q}%`)
        .eq('activa', true)
        .order('nombre')
        .limit(10)

      if (error || !data?.length) return

      const ids = data.map(r => r.id)
      const { data: ingsData } = await supabase
        .from('receta_ingredientes')
        .select('receta_id, cantidad, alimento_id, notas')
        .in('receta_id', ids)

      const ingPorReceta = {}
      for (const ing of ingsData || []) {
        if (!ingPorReceta[ing.receta_id]) ingPorReceta[ing.receta_id] = []
        ingPorReceta[ing.receta_id].push(ing)
      }

      const recetasConNutricion = await Promise.all(
        data.map(async rec => {
          const nutricion = await calcularNutricionReceta(rec.id)
          return {
            ...rec,
            _ingredientes:   ingPorReceta[rec.id] || [],
            _kcalPorPorcion: nutricion ? Math.round(nutricion.kcal / (rec.porciones || 1)) : null,
            _kcalTotal:      nutricion ? Math.round(nutricion.kcal) : null,
            _nutricionTotal: nutricion,
          }
        })
      )
      modal.resultadosRecetas = recetasConNutricion
    } finally {
      modal.cargandoRecetas = false
    }
  }, 300)
}

function seleccionarAlimento(a) {
  modal.seleccionado = a
  const ref = parseCantidadSugerida(a.cantidad_sugerida)
  modal.cantidad = isNaN(ref) ? (parseFloat(a.peso_neto_g) || 100) : ref
}
function seleccionarReceta(r) {
  modal.seleccionado = r
  modal.porciones = 1
}

const kcalPreview = computed(() => {
  if (!modal.seleccionado || modal.origen !== 'alimento') return 0
  const kcalP = parseFloat(modal.seleccionado.energia_kcal) || 0
  const ref = parseCantidadSugerida(modal.seleccionado.cantidad_sugerida)
  const pesoP = parseFloat(modal.seleccionado.peso_neto_g) || 100
  const base = isNaN(ref) || !ref ? pesoP : ref
  return Math.round((kcalP / base) * (modal.cantidad || 0))
})

const kcalPreviewReceta = computed(() => {
  if (!modal.seleccionado || modal.origen !== 'receta') return '?'
  const kpp = modal.seleccionado._kcalPorPorcion
  if (kpp == null) return '?'
  return Math.round(kpp * (modal.porciones || 1))
})

// ── CRUD Diario ──────────────────────────────────────────────────────────────
async function cargarEntradas() {
  if (!userId.value) return
  const { data, error } = await supabase
    .from('diario_alimenticio')
    .select('*')
    .eq('user_id', userId.value)
    .eq('fecha', fechaActual.value)
    .order('created_at')
  if (!error) entradas.value = data || []
}

async function guardarEntrada() {
  if (!modal.seleccionado || !userId.value) return

  if (modal.origen === 'alimento' && condiciones.value.celiaquía) {
    const a = modal.seleccionado
    const tieneGluten = a.contiene_gluten === true || a.contiene_gluten === 't'
    if (tieneGluten) {
      pedirConfirmacion('Contiene gluten', 'Este alimento contiene gluten. Por tu celiaquía debes evitarlo.')
      return
    }
  }

  if (modal.origen === 'alimento') {
    const a = modal.seleccionado
    const color = clasificarAlimento(a, condiciones.value)
    if (color === 'rojo') {
      pedirConfirmacion('Alimento en rojo', 'Este alimento está en rojo para tus padecimientos y conviene evitarlo.')
      return
    }
  }

  if (modal.origen === 'receta' && condiciones.value.celiaquía) {
    const rec = modal.seleccionado
    const ings = rec._ingredientes || []
    const tieneGluten = ings.some(ing => {
      const a = alimentoPorId.value.get(ing.alimento_id)
      return a && (a.contiene_gluten === true || a.contiene_gluten === 't')
    })
    if (tieneGluten) {
      pedirConfirmacion('Contiene gluten', 'Esta receta lleva ingredientes con gluten. Por tu celiaquía debes evitarla.')
      return
    }
  }

  if (modal.origen === 'receta') {
    const rec = modal.seleccionado
    const colorSem = colorReceta(rec)
    if (colorSem === 'rojo') {
      pedirConfirmacion('Receta en rojo', 'Esta receta lleva ingredientes en rojo para tus padecimientos y conviene evitarla.')
      return
    }
  }

  await ejecutarGuardado()
}

async function ejecutarGuardado() {
  if (!modal.seleccionado || !userId.value) return
  guardando.value = true
  try {
    const payload = {
      user_id:     userId.value,
      fecha:       fechaActual.value,
      tipo_comida: modal.tipo,
      origen:      modal.origen,
    }

    if (modal.origen === 'alimento') {
      const a     = modal.seleccionado
      const kP    = parseFloat(a.energia_kcal) || 0
      const ref   = parseCantidadSugerida(a.cantidad_sugerida)
      const pesoP = parseFloat(a.peso_neto_g)  || 100
      const base  = isNaN(ref) || !ref ? pesoP : ref
      const fact  = (modal.cantidad || base) / base
      const color = clasificarAlimento(a, condiciones.value)
      Object.assign(payload, {
        alimento_nombre: a.nombre,
        alimento_kcal:   r(kP * fact),
        alimento_prot:   r((parseFloat(a.proteina_g)         || 0) * fact),
        alimento_carbs:  r((parseFloat(a.hidratos_carbono_g) || 0) * fact),
        alimento_grasas: r((parseFloat(a.lipidos_g)          || 0) * fact),
        alimento_fibra:  r((parseFloat(a.fibra_g)            || 0) * fact),
        alimento_sodio:  r((parseFloat(a.sodio_mg)           || 0) * fact),
        alimento_azucar: r((parseFloat(a.azucar_g)           || 0) * fact),
        alimento_ig:     parseFloat(a.indice_glucemico) || null,
        contiene_gluten: a.contiene_gluten === true || a.contiene_gluten === 't',
        color_semaforo:  color,
        cantidad_g:      modal.cantidad,
      })
    } else {
      const rec    = modal.seleccionado
      const porTot = rec.porciones || 1
      const porUsu = modal.porciones || 1
      const factP  = porUsu / porTot
      const nutri  = rec._nutricionTotal
      const kcalCal = typeof kcalPreviewReceta.value === 'number' ? kcalPreviewReceta.value : null
      const colorSem = colorReceta(rec)
      Object.assign(payload, {
        receta_id:        rec.id,
        receta_nombre:    rec.nombre,
        receta_kcal:      kcalCal,
        receta_porciones: porUsu,
        color_semaforo:   colorSem,
        alimento_prot:   nutri ? r(nutri.prot   * factP) : null,
        alimento_carbs:  nutri ? r(nutri.carbs  * factP) : null,
        alimento_grasas: nutri ? r(nutri.grasas * factP) : null,
        alimento_fibra:  nutri ? r(nutri.fibra  * factP) : null,
        alimento_sodio:  nutri ? r(nutri.sodio  * factP) : null,
        alimento_azucar: nutri ? r(nutri.azucar * factP) : null,
      })
    }

    const { error } = await supabase.from('diario_alimenticio').insert(payload)
    if (error) throw error
    await cargarEntradas()
    cerrarModal()
    showToast('Agregado al diario', 'success')
  } catch (e) {
    console.error(e)
    showToast('No se pudo guardar. Inténtalo de nuevo.', 'error')
  } finally {
    guardando.value = false
  }
}

function r(n) { return Math.round(n * 10) / 10 }

async function eliminarEntrada(id) {
  const { error } = await supabase.from('diario_alimenticio').delete().eq('id', id)
  if (!error) {
    entradas.value = entradas.value.filter(e => e.id !== id)
    showToast('Registro eliminado', 'info')
  }
}

function showToast(message, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = message; toast.type = type; toast.show = true }, 50)
}

watch(fechaActual, cargarEntradas)
onMounted(async () => {
  if (store.hasProfile) {
    await ensureAlimentoMap()
    await loadFavoritos()
    cargarEntradas()
  }
})
</script>

<style scoped>
.fecha::first-letter { text-transform: uppercase; } .base { align-items: baseline; } .fina { height: 6px; } .tinta { color: var(--ink); }
.linea { border-top: 1px solid var(--ln) !important; padding-right: 12px; }
.lista { max-height: 280px; overflow-y: auto; flex: none; } .cuanto .field { width: 180px; }
@media (max-width: 1179px) { .resumen { order: -1; } }
</style>
