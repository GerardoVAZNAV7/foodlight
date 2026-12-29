<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab">
      <div class="col g4">
        <h1>Pacientes</h1>
        <p v-if="!loading" class="mut">{{ pacientes.length }} {{ pacientes.length === 1 ? 'paciente' : 'pacientes' }}, {{ pacientesConRegistroHoy }} con registro hoy</p>
      </div>
    </div>

    <Vacio v-if="loading" cargando>Cargando pacientes...</Vacio>
    <Vacio v-else-if="!pacientes.length" icono="users" titulo="Aún no tienes pacientes">Cuando un paciente te elija como su especialista al registrarse, aparecerá aquí.</Vacio>
    <template v-else>
      <div class="filtros quiebra">
        <Buscador v-model="busqueda" texto="Buscar paciente" />
        <Segmentos v-model="filtroCondicion" :opciones="condFiltros" nombre="Filtrar por padecimiento" />
      </div>
      <Vacio v-if="!pacientesFiltrados.length" icono="search-x" titulo="Sin resultados">Prueba con otro nombre o padecimiento.</Vacio>

      <div v-else class="pn np">
        <div class="li th fila solo-ancho"><span>Paciente</span><span>Padecimientos</span><span>IMC</span><span>Calorías de hoy</span><span>Semáforo de hoy</span><span></span></div>
        <div v-for="p in pacientesFiltrados" :key="p.id" class="li fila">
          <router-link :to="`/esp/paciente/${p.id}`" class="row g12 quien"><span class="av">{{ iniciales(p.nombre) }}</span><span class="col fx"><b>{{ p.nombre || 'Sin nombre' }}</b><span class="s mut">{{ p.edad !== null ? `${p.edad} años` : 'Edad sin registrar' }}</span></span></router-link>
          <span class="row g6 wrap conds"><Padecimiento v-for="k in activos(p._condiciones)" :key="k" :clave="k" /><span v-if="!activos(p._condiciones).length" class="s mut">Sin padecimientos</span></span>
          <span class="dato"><span class="s mut rot">IMC</span>{{ imc(p) }}</span>
          <span class="dato"><span class="s mut rot">Hoy</span><span v-if="p._registroHoy"><b>{{ num(p._kcalHoy) }}</b> <span class="mut">de {{ num(metaDeP(p)) }}</span></span><span v-else class="mut">Sin registro</span></span>
          <span class="sem"><Mezcla v-if="p._semaforo" :valor="p._semaforo" :barra="false" /><span v-else class="mut solo-ancho">—</span></span>
          <router-link :to="{ path: '/esp/reportes', query: { paciente: p.id } }" class="ib rep" :aria-label="'Ver reporte de ' + (p.nombre || 'paciente')" title="Ver reporte"><Icono n="chart-column" /></router-link>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, reactive } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { supabase } from '@/services/supabase'
import { PADECIMIENTOS, activos, iniciales, num } from '@/utils/etiquetas'
import { fechaLocal } from '@/utils/fecha'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Vacio from '@/components/Vacio.vue'
import Mezcla from '@/components/Mezcla.vue'
import Buscador from '@/components/Buscador.vue'
import Segmentos from '@/components/Segmentos.vue'
import Padecimiento from '@/components/Padecimiento.vue'

const store   = useUserStore()
const toast   = reactive({ show: false, message: '', type: 'success' })

const pacientes            = ref([])
const loading              = ref(false)
const busqueda             = ref('')
const filtroCondicion      = ref('')

const condFiltros = [
  { key: '', label: 'Todos' },
  ...Object.entries(PADECIMIENTOS).map(([key, p]) => ({ key, label: p.nombre })),
]

const pacientesConRegistroHoy = computed(() =>
  pacientes.value.filter(p => p._registroHoy).length
)

const pacientesFiltrados = computed(() => {
  let arr = pacientes.value
  if (busqueda.value) {
    const q = busqueda.value.toLowerCase()
    arr = arr.filter(p => (p.nombre || '').toLowerCase().includes(q))
  }
  if (filtroCondicion.value) {
    arr = arr.filter(p => p._condiciones?.[filtroCondicion.value])
  }
  return arr
})

function imc(p) {
  if (!p.peso_kg || !p.talla_cm) return '—'
  const h = p.talla_cm / 100
  return (p.peso_kg / (h * h)).toFixed(1)
}

const TDEE_FALLBACK = 2000
function metaDeP(p) {
  if (p._dieta?.kcal_objetivo) return p._dieta.kcal_objetivo
  if (!p.peso_kg || !p.talla_cm || !p.edad || !p.sexo) return TDEE_FALLBACK
  const tmb = p.sexo === 'M'
    ? 10 * p.peso_kg + 6.25 * p.talla_cm - 5 * p.edad + 5
    : 10 * p.peso_kg + 6.25 * p.talla_cm - 5 * p.edad - 161
  return Math.round(tmb * parseFloat(p.actividad || 1.375))
}

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

// ── Cargar pacientes ─────────────────────────────────────────────────────
async function cargarPacientes() {
  const userId = store.authUser?.id
  if (!userId) return
  loading.value = true

  try {
    const { data: profs } = await supabase
      .from('profiles')
      .select('*')
      .eq('especialista_id', userId)
      .eq('especialista', false)
      .order('nombre')

    if (!profs?.length) { pacientes.value = []; return }

    const ids = profs.map(p => p.id)
    const hoy = fechaLocal()

    const [{ data: conds }, { data: diario }, { data: dietasData }] = await Promise.all([
      supabase.from('usuario_condiciones')
        .select('usuario_id, activa, condiciones_medicas(clave)')
        .in('usuario_id', ids),
      supabase.from('diario_alimenticio')
        .select('*').in('user_id', ids).eq('fecha', hoy).order('created_at'),
      supabase.from('dietas').select('*').in('paciente_id', ids).eq('activa', true).order('created_at', { ascending: false }),
    ])

    // Construir mapa de condiciones: solo las activas
    const condPorPaciente = {}
    for (const c of conds || []) {
      if (!c.activa) continue                   // ← filtramos inactivas aquí
      if (!condPorPaciente[c.usuario_id]) condPorPaciente[c.usuario_id] = {}
      condPorPaciente[c.usuario_id][c.condiciones_medicas.clave] = true
    }

    const diarioPorPaciente = {}
    for (const e of diario || []) {
      if (!diarioPorPaciente[e.user_id]) diarioPorPaciente[e.user_id] = []
      diarioPorPaciente[e.user_id].push(e)
    }

    const dietaPorPaciente = {}
    for (const d of dietasData || []) {
      if (d.paciente_id && !dietaPorPaciente[d.paciente_id]) {
        dietaPorPaciente[d.paciente_id] = d
      }
    }

    pacientes.value = profs.map(p => {
      const entradas = diarioPorPaciente[p.id] || []
      const kcalHoy = entradas.reduce((s, e) =>
        s + parseFloat(e.origen === 'receta' ? (e.receta_kcal || 0) : (e.alimento_kcal || 0)), 0)
      const semaforo = { verde: 0, amarillo: 0, rojo: 0 }
      for (const e of entradas) {
        if (e.color_semaforo && semaforo[e.color_semaforo] !== undefined) semaforo[e.color_semaforo]++
      }
      let edad = null
      if (p.fecha_nacimiento) {
        const [y, m, d] = p.fecha_nacimiento.split('-').map(Number)
        const hoyDate = new Date()
        edad = hoyDate.getFullYear() - y
        if (new Date(hoyDate.getFullYear(), m - 1, d) > hoyDate) edad--
      }
      return {
        ...p, edad,
        _condiciones: condPorPaciente[p.id] || {},
        _entradasHoy: entradas,
        _kcalHoy: entradas.length ? Math.round(kcalHoy) : null,
        _registroHoy: entradas.length > 0,
        _semaforo: entradas.length ? semaforo : null,
        _dieta: dietaPorPaciente[p.id] || null,
      }
    })
  } catch (e) {
    showToast('Error al cargar pacientes: ' + e.message, 'error')
  } finally {
    loading.value = false
  }
}

onMounted(cargarPacientes)
</script>

<style scoped>
.fila { display: grid; grid-template-columns: minmax(180px, 1.3fr) minmax(160px, 1.5fr) 60px 130px 150px 44px; gap: 16px; }
.quien { position: static; } .quien:hover b { text-decoration: underline; } .rot { display: none; }
.quiebra :deep(.seg) { flex: 0 1 auto; }
@media (max-width: 1240px) { .quiebra { flex-direction: column; align-items: stretch; } .quiebra :deep(.con-ic) { flex: none; } }
@media (max-width: 1099px) {
  .solo-ancho { display: none !important; }
  .fila { grid-template-columns: 1fr 1fr 44px; gap: 10px 12px; padding: 16px; }
  .quien { grid-column: 1 / 3; } .rep { grid-column: 3; grid-row: 1; } .conds { grid-column: 1 / -1; }
  .rot { display: block; } .dato { display: flex; flex-direction: column; } .sem { grid-column: 1 / -1; } .sem:empty { display: none; }
}
</style>
