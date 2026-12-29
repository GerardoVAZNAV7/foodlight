<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab"><div class="col g4"><h1>Alimentos</h1><p v-if="!loading" class="mut">{{ num(alimentosFiltrados.length) }} de {{ num(alimentos.length) }} alimentos</p></div><button type="button" class="bt pri" @click="abrirModal()"><Icono n="plus" />Nuevo alimento</button></div>
    <div class="filtros"><Buscador v-model="busqueda" texto="Buscar alimento" /><select v-model="grupoFiltro" class="inp" aria-label="Grupo"><option value="">Todos los grupos</option><option v-for="g in grupos" :key="g.id" :value="g.id">{{ g.nombre }}</option></select></div>

    <Vacio v-if="loading" cargando>Cargando alimentos...</Vacio>
    <Vacio v-else-if="!alimentosFiltrados.length" icono="search-x" titulo="Sin resultados">Prueba con otro nombre o grupo.</Vacio>
    <template v-else>
      <div class="pn np">
        <div class="li th fila solo-pc"><span>Alimento</span><span>Energía</span><span>Sodio</span><span>Índice glucémico</span><span>Gluten</span><span></span></div>
        <div v-for="a in enPagina" :key="a.id" class="li fila">
          <span class="col nom"><b>{{ a.nombre }}</b><span class="s mut">{{ a.grupo_nombre }}</span></span>
          <span>{{ num(a.energia_kcal) }} kcal</span>
          <span><span class="mut solo-mv ro">Sodio</span>{{ a.sodio_mg == null ? '—' : num(a.sodio_mg) + ' mg' }}</span>
          <span><span class="mut solo-mv ro">IG</span>{{ num(a.indice_glucemico) }}</span>
          <span class="glu"><span v-if="a.contiene_gluten" class="row g6"><Icono n="wheat" :s="18" class="bc" />Con gluten</span><span v-else class="mut">{{ a.contiene_gluten === null ? 'Sin información' : 'Sin gluten' }}</span></span>
          <span class="row acc"><button type="button" class="ib" :aria-label="'Editar ' + a.nombre" @click="abrirModal(a)"><Icono n="pencil" /></button><button type="button" class="ib dan" :aria-label="'Eliminar ' + a.nombre" @click="confirmDelete = a"><Icono n="trash-2" /></button></span>
        </div>
      </div>
      <nav v-if="paginas > 1" class="row g16 cen" aria-label="Páginas"><button type="button" class="ib marco" aria-label="Página anterior" :disabled="pagina === 1" @click="pagina--"><Icono n="chevron-left" /></button><span>Página {{ pagina }} de {{ paginas }}</span><button type="button" class="ib marco" aria-label="Página siguiente" :disabled="pagina === paginas" @click="pagina++"><Icono n="chevron-right" /></button></nav>
    </template>

    <Hoja :abierta="modal.open" :titulo="modal.editando ? 'Editar alimento' : 'Nuevo alimento'" @cerrar="cerrarModal">
      <form class="col g20" @submit.prevent="guardar">
        <div class="campos">
          <div class="field todo"><label for="an">Nombre</label><input id="an" v-model="form.nombre" class="inp" required /></div>
          <div class="field todo"><label for="ag">Grupo</label><select id="ag" v-model="form.grupo_id" class="inp" required><option value="" disabled>Seleccionar</option><option v-for="g in grupos" :key="g.id" :value="g.id">{{ g.nombre }}</option></select></div>
          <div class="field"><label for="ac">Porción sugerida</label><input id="ac" v-model="form.cantidad_sugerida" class="inp" placeholder="1/2" /></div>
          <div class="field"><label for="au">Unidad</label><input id="au" v-model="form.unidad" class="inp" placeholder="taza" /></div>
        </div>
        <h3>Contenido por porción</h3>
        <div class="campos"><div v-for="c in CAMPOS" :key="c.k" class="field"><label :for="c.k">{{ c.t }}</label><input :id="c.k" v-model.number="form[c.k]" type="number" min="0" step="any" class="inp" /></div></div>
        <Opcion v-model="form.contiene_gluten" icono="wheat">Contiene gluten</Opcion>
        <div class="row g12 end"><button type="button" class="bt sec" @click="cerrarModal">Cancelar</button><button type="submit" class="bt pri" :disabled="guardando"><Icono v-if="guardando" n="loader-circle" class="girar" />{{ guardando ? 'Guardando...' : modal.editando ? 'Guardar cambios' : 'Crear alimento' }}</button></div>
      </form>
    </Hoja>
    <Confirmar :abierta="!!confirmDelete" titulo="Eliminar alimento" :ocupado="eliminando" @cerrar="confirmDelete = null" @aceptar="confirmarEliminar">Se eliminará <b>{{ confirmDelete?.nombre }}</b> del catálogo. No se puede deshacer.</Confirmar>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { supabase } from '@/services/supabase'
import { useFoodData } from '@/composables/useFoodData'
import { num } from '@/utils/etiquetas'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Hoja from '@/components/Hoja.vue'
import Vacio from '@/components/Vacio.vue'
import Opcion from '@/components/Opcion.vue'
import Buscador from '@/components/Buscador.vue'
import Confirmar from '@/components/Confirmar.vue'

const { getAlimentos } = useFoodData()

const CAMPOS = [
  { k: 'peso_bruto_g', t: 'Peso bruto (g)' }, { k: 'peso_neto_g', t: 'Peso neto (g)' },
  { k: 'energia_kcal', t: 'Energía (kcal)' }, { k: 'proteina_g', t: 'Proteína (g)' },
  { k: 'lipidos_g', t: 'Grasas (g)' }, { k: 'hidratos_carbono_g', t: 'Carbohidratos (g)' },
  { k: 'azucar_g', t: 'Azúcar (g)' }, { k: 'fibra_g', t: 'Fibra (g)' },
  { k: 'sodio_mg', t: 'Sodio (mg)' }, { k: 'colesterol_mg', t: 'Colesterol (mg)' },
  { k: 'indice_glucemico', t: 'Índice glucémico' }, { k: 'carga_glucemica', t: 'Carga glucémica' },
]

const toast = reactive({ show: false, message: '', type: 'success' })
const loading   = ref(false)
const guardando = ref(false)
const eliminando = ref(false)
const alimentos = ref([])
const grupos    = ref([])
const busqueda  = ref('')
const grupoFiltro = ref('')
const confirmDelete = ref(null)

const modal = reactive({ open: false, editando: false, id: null })

const formBase = () => ({
  nombre: '', grupo_id: '', cantidad_sugerida: '', unidad: '',
  peso_bruto_g: null, peso_neto_g: null,
  energia_kcal: null, proteina_g: null, lipidos_g: null,
  hidratos_carbono_g: null, azucar_g: null, fibra_g: null,
  sodio_mg: null, colesterol_mg: null,
  indice_glucemico: null, carga_glucemica: null,
  contiene_gluten: false,
})

const form = reactive(formBase())

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

const alimentosFiltrados = computed(() => {
  let arr = alimentos.value
  if (busqueda.value) arr = arr.filter(a => a.nombre.toLowerCase().includes(busqueda.value.toLowerCase()))
  if (grupoFiltro.value) arr = arr.filter(a => a.grupo_id == grupoFiltro.value)
  return arr
})

const POR_PAGINA = 25
const pagina = ref(1)
const paginas = computed(() => Math.ceil(alimentosFiltrados.value.length / POR_PAGINA))
const enPagina = computed(() => alimentosFiltrados.value.slice((pagina.value - 1) * POR_PAGINA, pagina.value * POR_PAGINA))
watch([busqueda, grupoFiltro], () => { pagina.value = 1 })

async function cargar() {
  loading.value = true
  try {
    const [als, { data: grps }] = await Promise.all([
      getAlimentos(true),
      supabase.from('grupos_alimentos').select('*').order('nombre'),
    ])
    alimentos.value = als
    grupos.value = grps || []
  } catch (e) {
    showToast('No se pudieron cargar los alimentos: ' + e.message, 'error')
  } finally {
    loading.value = false
  }
}

function abrirModal(alimento = null) {
  Object.assign(form, formBase())
  if (alimento) {
    Object.assign(form, {
      nombre: alimento.nombre || '',
      grupo_id: alimento.grupo_id || '',
      cantidad_sugerida: alimento.cantidad_sugerida || '',
      unidad: alimento.unidad || '',
      peso_bruto_g: alimento.peso_bruto_g ?? null,
      peso_neto_g: alimento.peso_neto_g ?? null,
      energia_kcal: alimento.energia_kcal ?? null,
      proteina_g: alimento.proteina_g ?? null,
      lipidos_g: alimento.lipidos_g ?? null,
      hidratos_carbono_g: alimento.hidratos_carbono_g ?? null,
      azucar_g: alimento.azucar_g ?? null,
      fibra_g: alimento.fibra_g ?? null,
      sodio_mg: alimento.sodio_mg ?? null,
      colesterol_mg: alimento.colesterol_mg ?? null,
      indice_glucemico: alimento.indice_glucemico ?? null,
      carga_glucemica: alimento.carga_glucemica ?? null,
      contiene_gluten: alimento.contiene_gluten || false,
    })
    modal.editando = true
    modal.id = alimento.id
  } else {
    modal.editando = false
    modal.id = null
  }
  modal.open = true
}

function cerrarModal() { modal.open = false }

async function guardar() {
  if (!form.nombre.trim() || !form.grupo_id) {
    showToast('El nombre y grupo son obligatorios.', 'error'); return
  }
  guardando.value = true
  showToast('Guardando...', 'loading')
  try {
    const payload = { ...form, nombre: form.nombre.trim() }
    for (const { k } of CAMPOS) if (payload[k] === '') payload[k] = null
    let error
    if (modal.editando) {
      ;({ error } = await supabase.from('alimentos').update(payload).eq('id', modal.id))
    } else {
      ;({ error } = await supabase.from('alimentos').insert(payload))
    }
    if (error) throw error
    showToast(modal.editando ? 'Alimento actualizado' : 'Alimento creado', 'success')
    cerrarModal()
    cargar()
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    guardando.value = false
  }
}

async function confirmarEliminar() {
  if (!confirmDelete.value) return
  eliminando.value = true
  try {
    const { error } = await supabase.from('alimentos').delete().eq('id', confirmDelete.value.id)
    if (error) throw error
    showToast('Alimento eliminado', 'info')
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

<style scoped>
.fila { display: grid; grid-template-columns: minmax(0, 1fr) 100px 100px 130px 140px 88px; gap: 16px; }
@media (max-width: 1099px) and (min-width: 900px) { .fila { grid-template-columns: minmax(0, 1fr) 90px 90px 70px 120px 88px; gap: 12px; } }
@media (max-width: 899px) { .fila { grid-template-columns: auto auto 1fr 88px; gap: 6px 16px; font-size: 15px; } .nom { grid-column: 1 / 4; } .acc { grid-column: 4; grid-row: 1; } .glu { grid-column: 1 / -1; } .ro { display: inline !important; margin-right: 6px; } }
</style>
