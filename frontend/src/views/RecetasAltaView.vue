<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <router-link to="/esp/recetas" class="volver"><Icono n="arrow-left" />Recetas</router-link>
    <h1>{{ route.params.id ? 'Editar receta' : 'Nueva receta' }}</h1>
    <form class="dos" novalidate @submit.prevent="guardar">
      <div class="col g16">
        <section class="pn">
          <h2>Información</h2>
          <div class="campos">
            <div class="field todo"><label for="rn">Nombre</label><input id="rn" v-model="form.nombre" class="inp" /></div>
            <div class="field todo"><label for="rd">Descripción</label><textarea id="rd" v-model="form.descripcion" class="inp" rows="2"></textarea></div>
            <div class="field todo"><label for="rt">Tiempo de comida</label><select id="rt" v-model="form.tipo_comida" class="inp"><option v-for="m in COMIDAS" :key="m.key" :value="m.key">{{ m.label }}</option></select></div>
            <div class="field"><label for="rp">Porciones</label><input id="rp" v-model.number="form.porciones" type="number" min="1" max="50" class="inp" /></div>
            <div class="field"><label for="rm">Tiempo (minutos)</label><input id="rm" v-model.number="form.tiempo_min" type="number" min="1" max="1440" class="inp" /></div>
          </div>
        </section>
        <section class="pn np">
          <div class="hd"><h2>Ingredientes</h2><button type="button" class="bt sec sm" @click="abrirSelector"><Icono n="plus" :s="18" />Agregar</button></div>
          <p v-if="!ingredientes.length" class="li mut linea">Agrega alimentos del catálogo.</p>
          <div v-for="(ing, i) in ingredientes" :key="i" class="li linea ing">
            <span class="fx col"><b>{{ ing._alimento?.nombre || ing.notas }}</b><span class="s mut">{{ num(ing._n.kcal) }} kcal</span></span>
            <input v-model.number="ing.cantidad" type="number" min="0" step="any" class="inp cant" :aria-label="'Cantidad de ' + ing.notas" />
            <select v-model="ing.unidad" class="inp uni" :aria-label="'Unidad de ' + ing.notas"><option v-for="u in unidades(ing.unidad)" :key="u" :value="u">{{ u }}</option></select>
            <button type="button" class="ib" :aria-label="'Quitar ' + ing.notas" @click="quitarIngrediente(i)"><Icono n="x" /></button>
          </div>
        </section>
        <section class="pn">
          <div class="field"><label for="ri">Preparación</label><textarea id="ri" v-model="form.instrucciones" class="inp" rows="6"></textarea><span class="hp">Escribe un paso por línea.</span></div>
          <div class="field"><label for="ru">Enlace de la imagen (opcional)</label><input id="ru" v-model="form.imagen_url" type="url" class="inp" /></div>
        </section>
      </div>
      <aside class="pn">
        <h2>Por porción</h2>
        <div class="row g8 base"><span class="num">{{ num(resumen.kcal) }}</span><span class="mut">kcal</span></div>
        <div class="datos"><Dato titulo="Proteína">{{ num(resumen.prot) }} g</Dato><Dato titulo="Carbohidratos">{{ num(resumen.carbs) }} g</Dato><Dato titulo="Grasas">{{ num(resumen.grasas) }} g</Dato><Dato titulo="Fibra">{{ num(resumen.fibra) }} g</Dato><Dato titulo="Sodio">{{ num(resumen.sodio) }} mg</Dato></div>
        <p class="s mut">Se calcula con los ingredientes.</p>
        <Opcion v-model="form.activa">Visible para los pacientes</Opcion>
        <button type="submit" class="bt pri" :disabled="guardando"><Icono v-if="guardando" n="loader-circle" class="girar" />{{ guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear receta' }}</button>
      </aside>
    </form>

    <Hoja :abierta="selectorOpen" titulo="Agregar ingrediente" @cerrar="selectorOpen = false">
      <Buscador ref="searchInput" v-model="busquedaAlimento" texto="Buscar alimento" />
      <div v-if="alimentosFiltrados.length" class="pn np lista"><button v-for="a in alimentosFiltrados" :key="a.id" type="button" class="li" :class="{ sel: alimentoSeleccionado?.id === a.id }" :aria-pressed="alimentoSeleccionado?.id === a.id" @click="seleccionarAlimento(a)"><span class="fx col"><b>{{ a.nombre }}</b><span class="s mut">{{ a.grupo_nombre }}</span></span><span class="s">{{ num(a.energia_kcal) }} kcal</span></button></div>
      <p v-else class="mut">{{ todosAlimentos.length ? 'Sin resultados' : 'Cargando alimentos...' }}</p>
      <template v-if="alimentoSeleccionado">
        <div class="campos"><div class="field"><label for="ca">Cantidad</label><input id="ca" v-model.number="cantidadAgregar" type="number" min="0" step="any" class="inp" /></div><div class="field"><label for="un">Unidad</label><select id="un" v-model="unidadAgregar" class="inp"><option v-for="u in unidades(alimentoSeleccionado.unidad)" :key="u" :value="u">{{ u }}</option></select></div></div>
        <button type="button" class="bt pri" @click="agregarAlimento">Agregar a la receta</button>
      </template>
    </Hoja>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { supabase } from '@/services/supabase'
import { useFoodData } from '@/composables/useFoodData'
import { COMIDAS, num } from '@/utils/etiquetas'
import { porciones } from '@/utils/nutricion'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Hoja from '@/components/Hoja.vue'
import Dato from '@/components/Dato.vue'
import Opcion from '@/components/Opcion.vue'
import Buscador from '@/components/Buscador.vue'

const { getAlimentos } = useFoodData()

const route = useRoute()
const router = useRouter()
const toast = reactive({ show: false, message: '', type: 'success' })

const editando = ref(false)
const recetaId = ref(null)
const guardando = ref(false)
const selectorOpen = ref(false)
const busquedaAlimento = ref('')
const searchInput = ref(null)
const cantidadAgregar = ref(100)
const unidadAgregar = ref('g')
const alimentoSeleccionado = ref(null)

const todosAlimentos = ref([])
const UNIDADES = ['g', 'ml', 'pieza', 'taza', 'cucharada', 'cucharadita', 'al gusto']
const unidades = actual => [...new Set([...UNIDADES, actual || 'g'])]   // conserva las que ya use la receta

const form = reactive({
  nombre: '',
  descripcion: '',
  tipo_comida: 'comida',
  porciones: 1,
  tiempo_min: 15,
  instrucciones: '',
  imagen_url: '',
  activa: true,
})

const ingredientes = reactive([])

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

const alimentosFiltrados = computed(() => {
  if (!busquedaAlimento.value) return todosAlimentos.value.slice(0, 30)
  const q = busquedaAlimento.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return todosAlimentos.value.filter(a =>
    a.nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)
  ).slice(0, 30)
})

// ── Calcular resumen nutricional ──
const CAMPOS = { kcal: 'energia_kcal', prot: 'proteina_g', carbs: 'hidratos_carbono_g', grasas: 'lipidos_g', fibra: 'fibra_g', sodio: 'sodio_mg' }

function crearIngrediente(datos) {
  const ing = reactive({ ...datos })
  ing._n = computed(() => {
    const p = ing._alimento ? porciones(ing._alimento, ing.cantidad, ing.unidad) : 0
    return Object.fromEntries(Object.entries(CAMPOS).map(([k, campo]) => [k, (parseFloat(ing._alimento?.[campo]) || 0) * p]))
  })
  return ing
}
const resumen = computed(() => Object.fromEntries(Object.keys(CAMPOS).map(k =>
  [k, Math.round(ingredientes.reduce((s, i) => s + i._n[k], 0) / (form.porciones || 1))])))

// ── Selector de ingredientes ──
async function abrirSelector() {
  selectorOpen.value = true
  busquedaAlimento.value = ''
  alimentoSeleccionado.value = null
  cantidadAgregar.value = 100
  unidadAgregar.value = 'g'
  await nextTick()
  searchInput.value?.focus()
}

function seleccionarAlimento(a) {
  alimentoSeleccionado.value = a
  const u = a.unidad || 'g'
  unidadAgregar.value = u
  cantidadAgregar.value = ['g', 'ml'].includes(u) ? 100 : 1
}

function agregarAlimento() {
  if (!alimentoSeleccionado.value) return
  const a = alimentoSeleccionado.value
  ingredientes.push(crearIngrediente({
    _alimento: a,
    alimento_id: a.id,
    cantidad: cantidadAgregar.value || 1,
    unidad: unidadAgregar.value,
    notas: a.nombre,
  }))
  showToast(`${a.nombre}: agregado`)
  alimentoSeleccionado.value = null
}

function quitarIngrediente(i) {
  ingredientes.splice(i, 1)
}

// ── Cargar datos iniciales ──
async function cargarAlimentos() {
  todosAlimentos.value = await getAlimentos()
}

async function cargarReceta(id) {
  const { data: rec } = await supabase.from('recetas').select('*').eq('id', id).single()
  if (!rec) return
  editando.value = true
  recetaId.value = rec.id
  form.nombre = rec.nombre || ''
  form.descripcion = rec.descripcion || ''
  form.tipo_comida = rec.tipo_comida || 'comida'
  form.porciones = rec.porciones || 1
  form.tiempo_min = rec.tiempo_min || 15
  form.instrucciones = rec.instrucciones || ''
  form.imagen_url = rec.imagen_url || ''
  form.activa = rec.activa !== false

  const { data: ings } = await supabase
    .from('receta_ingredientes')
    .select('*')
    .eq('receta_id', id)

  const ids = (ings || []).map(i => i.alimento_id)
  const { data: alis } = ids.length
    ? await supabase.from('alimentos').select('*').in('id', ids)
    : { data: [] }
  const alimMap = new Map((alis || []).map(a => [a.id, a]))

  for (const ing of ings || []) {
    const a = alimMap.get(ing.alimento_id)
    ingredientes.push(crearIngrediente({
      _alimento: a || null,
      alimento_id: ing.alimento_id,
      cantidad: ing.cantidad,
      unidad: ing.unidad || 'g',
      notas: ing.notas || a?.nombre || '',
    }))
  }
}

// ── Guardar receta ──
async function guardar() {
  if (!form.nombre.trim()) { showToast('El nombre es obligatorio.', 'error'); return }
  if (!ingredientes.length) { showToast('Agrega al menos un ingrediente.', 'error'); return }
  guardando.value = true
  showToast('Guardando...', 'loading')
  try {
    const recetaPayload = {
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || null,
      tipo_comida: form.tipo_comida,
      porciones: form.porciones || 1,
      tiempo_min: form.tiempo_min || null,
      instrucciones: form.instrucciones.trim() || null,
      imagen_url: form.imagen_url.trim() || null,
      activa: form.activa,
      updated_at: new Date().toISOString(),
    }

    let newId
    if (editando.value) {
      const { error } = await supabase.from('recetas').update(recetaPayload).eq('id', recetaId.value)
      if (error) throw error
      newId = recetaId.value
      await supabase.from('receta_ingredientes').delete().eq('receta_id', newId)
    } else {
      const { data, error } = await supabase.from('recetas').insert(recetaPayload).select('id').single()
      if (error) throw error
      newId = data.id
    }

    const ingRows = ingredientes.map(ing => ({
      receta_id: newId,
      alimento_id: ing.alimento_id,
      cantidad: ing.cantidad || 0,
      unidad: ing.unidad || 'g',
      notas: ing.notas || null,
    }))
    const { error: ingErr } = await supabase.from('receta_ingredientes').insert(ingRows)
    if (ingErr) throw ingErr

    showToast(editando.value ? 'Receta actualizada' : 'Receta creada', 'success')
    router.push('/esp/recetas')
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    guardando.value = false
  }
}

onMounted(async () => {
  cargarAlimentos().catch(e => showToast('No se pudieron cargar los alimentos: ' + e.message, 'error'))
  if (route.params.id) {
    await cargarReceta(route.params.id)
  }
})
</script>

<style scoped>
.linea { border-top: 1px solid var(--ln) !important; } .base { align-items: baseline; } .cant { width: 92px; } .uni { width: 120px; }
.lista { max-height: 300px; overflow-y: auto; flex: none; }
@media (max-width: 599px) { .ing { flex-wrap: wrap; } .ing > .fx { flex: 1 0 100%; } .cant { flex: 1; } .uni { flex: 1; } }
</style>
