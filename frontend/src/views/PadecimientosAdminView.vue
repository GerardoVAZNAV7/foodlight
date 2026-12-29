<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="cab"><div class="col g4"><h1>Padecimientos</h1><p class="mut">Los límites que usa cada padecimiento</p></div><button type="button" class="bt pri" @click="abrirModal()"><Icono n="plus" />Nuevo padecimiento</button></div>

    <Vacio v-if="loading" cargando>Cargando padecimientos...</Vacio>
    <Vacio v-else-if="!condiciones.length" icono="stethoscope" titulo="Aún no hay padecimientos">Agrega el primero para definir sus límites.</Vacio>
    <div v-else class="par">
      <section v-for="c in condiciones" :key="c.id" class="pn">
        <div class="row g12"><Icono :n="iconoPadecimiento(c.clave, c.icono)" :s="28" class="bc" /><h2 class="fx">{{ c.nombre }}</h2><span class="row"><button type="button" class="ib" :aria-label="'Editar ' + c.nombre" @click="abrirModal(c)"><Icono n="pencil" /></button><button type="button" class="ib dan" :aria-label="'Eliminar ' + c.nombre" @click="confirmDelete = c"><Icono n="trash-2" /></button></span></div>
        <p v-if="c.descripcion" class="mut">{{ c.descripcion }}</p>
        <ul v-if="reglasPorCond[c.id]?.length" class="col g8">
          <li v-for="r in reglasPorCond[c.id]" :key="r.id" class="row g12 regla" :class="'t-' + r.color"><Forma :color="r.color" /><span class="fx"><b>{{ NIVELES[r.color] }}</b>: {{ textoRegla(r) }}</span><button type="button" class="ib" :aria-label="'Eliminar regla: ' + textoRegla(r)" @click="eliminarRegla(r)"><Icono n="x" :s="18" /></button></li>
        </ul>
        <p v-else class="mut">Sin límites definidos</p>
        <button type="button" class="bt txt sm ini" @click="abrirRegla(c)"><Icono n="plus" :s="18" />Agregar regla</button>
      </section>
    </div>

    <Hoja :abierta="modal.open" :titulo="modal.editando ? 'Editar padecimiento' : 'Nuevo padecimiento'" @cerrar="cerrarModal">
      <form class="col g20" @submit.prevent="guardar">
        <div class="field"><label for="cn">Nombre</label><input id="cn" v-model="form.nombre" class="inp" required /></div>
        <div class="field"><label for="cc">Clave interna</label><input id="cc" v-model="form.clave" class="inp" required /><span class="hp">Identifica al padecimiento en el sistema. Ejemplo: hipertension</span></div>
        <div class="field"><span class="lb" id="ci">Icono</span><div class="row g8 wrap" role="radiogroup" aria-labelledby="ci"><button v-for="i in ICONOS_PADECIMIENTO" :key="i" type="button" role="radio" class="ib marco" :class="{ elegido: form.icono === i }" :aria-checked="form.icono === i" :aria-label="i" @click="form.icono = i"><Icono :n="i" :s="22" /></button></div></div>
        <div class="field"><label for="cd">Descripción</label><textarea id="cd" v-model="form.descripcion" class="inp"></textarea></div>
        <div class="row g12 end"><button type="button" class="bt sec" @click="cerrarModal">Cancelar</button><button type="submit" class="bt pri" :disabled="guardando">{{ guardando ? 'Guardando...' : modal.editando ? 'Guardar cambios' : 'Crear padecimiento' }}</button></div>
      </form>
    </Hoja>

    <Hoja :abierta="modalRegla.open" :titulo="'Nueva regla de ' + modalRegla.condNombre.toLowerCase()" @cerrar="modalRegla.open = false">
      <form class="col g20" @submit.prevent="guardarRegla">
        <div class="field"><label for="rc">Nutriente</label><select id="rc" v-model="reglaForm.campo_nutriente" class="inp" required><option value="" disabled>Seleccionar</option><option v-for="(n, k) in NUTRIENTES" :key="k" :value="k">{{ n[0] }}{{ n[1] && ` (${n[1]})` }}</option></select></div>
        <div class="field"><span class="lb">Nivel</span><div class="row g8 wrap" role="radiogroup" aria-label="Nivel"><button v-for="(t, k) in NIVELES" :key="k" type="button" role="radio" class="chk nivel" :class="{ on: reglaForm.color === k }" :aria-checked="reglaForm.color === k" @click="reglaForm.color = k"><Forma :color="k" />{{ t }}</button></div></div>
        <div v-if="reglaForm.campo_nutriente !== 'contiene_gluten'" class="campos"><div class="field"><label for="ri">Desde</label><input id="ri" v-model.number="reglaForm.umbral_min" type="number" step="any" class="inp" placeholder="Sin mínimo" /></div><div class="field"><label for="ra">Hasta</label><input id="ra" v-model.number="reglaForm.umbral_max" type="number" step="any" class="inp" placeholder="Sin máximo" /></div></div>
        <div class="campos"><div class="field"><label for="rp">Prioridad</label><input id="rp" v-model.number="reglaForm.prioridad" type="number" min="1" max="10" class="inp" /></div><div class="field"><label for="rd">Descripción</label><input id="rd" v-model="reglaForm.descripcion" class="inp" /></div></div>
        <div class="row g12 end"><button type="button" class="bt sec" @click="modalRegla.open = false">Cancelar</button><button type="submit" class="bt pri" :disabled="guardandoRegla">{{ guardandoRegla ? 'Guardando...' : 'Agregar regla' }}</button></div>
      </form>
    </Hoja>
    <Confirmar :abierta="!!confirmDelete" titulo="Eliminar padecimiento" :ocupado="eliminando" @cerrar="confirmDelete = null" @aceptar="confirmarEliminar">Se eliminará <b>{{ confirmDelete?.nombre }}</b> con todas sus reglas. No se puede deshacer.</Confirmar>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { supabase } from '@/services/supabase'
import { ICONOS_PADECIMIENTO, NIVELES, iconoPadecimiento, num } from '@/utils/etiquetas'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'
import Forma from '@/components/Forma.vue'
import Hoja from '@/components/Hoja.vue'
import Vacio from '@/components/Vacio.vue'
import Confirmar from '@/components/Confirmar.vue'

const NUTRIENTES = {
  sodio_mg: ['Sodio', 'mg'], azucar_g: ['Azúcar', 'g'], indice_glucemico: ['Índice glucémico', ''],
  contiene_gluten: ['Gluten', ''], energia_kcal: ['Energía', 'kcal'], lipidos_g: ['Grasas', 'g'],
  ag_saturados_g: ['Grasas saturadas', 'g'], colesterol_mg: ['Colesterol', 'mg'], etanol_g: ['Alcohol', 'g'],
}
function textoRegla({ campo_nutriente: campo, color, umbral_min: min, umbral_max: max }) {
  if (campo === 'contiene_gluten') return color === 'verde' ? 'sin gluten' : 'contiene gluten'
  const [nombre, unidad] = NUTRIENTES[campo] || [campo, '']
  const rango = min != null && max != null ? `de ${num(min)} a ${num(max)}` : min != null ? `desde ${num(min)}` : max != null ? `hasta ${num(max)}` : 'cualquier cantidad'
  return `${nombre.toLowerCase()} ${rango} ${unidad}`.trim()
}

const toast = reactive({ show: false, message: '', type: 'success' })
const loading = ref(false)
const guardando = ref(false)
const guardandoRegla = ref(false)
const eliminando = ref(false)
const condiciones = ref([])
const reglas = ref([])
const confirmDelete = ref(null)

const modal = reactive({ open: false, editando: false, id: null })
const modalRegla = reactive({ open: false, condId: null, condNombre: '' })

const form = reactive({ nombre: '', clave: '', icono: '', descripcion: '' })
const reglaForm = reactive({
  campo_nutriente: '', color: '', umbral_min: null, umbral_max: null,
  descripcion: '', prioridad: 1,
})

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

const reglasPorCond = computed(() => {
  const m = {}
  for (const r of reglas.value) {
    if (!m[r.condicion_id]) m[r.condicion_id] = []
    m[r.condicion_id].push(r)
  }
  return m
})

async function cargar() {
  loading.value = true
  const [{ data: conds }, { data: regs }] = await Promise.all([
    supabase.from('condiciones_medicas').select('*').order('nombre'),
    supabase.from('reglas_semaforo').select('*').order('prioridad'),
  ])
  condiciones.value = conds || []
  reglas.value = regs || []
  loading.value = false
}

function abrirModal(c = null) {
  Object.assign(form, { nombre: '', clave: '', icono: 'stethoscope', descripcion: '' })
  if (c) {
    form.nombre = c.nombre; form.clave = c.clave
    form.icono = iconoPadecimiento(c.clave, c.icono); form.descripcion = c.descripcion || ''
    modal.editando = true; modal.id = c.id
  } else {
    modal.editando = false; modal.id = null
  }
  modal.open = true
}

function cerrarModal() { modal.open = false }

async function guardar() {
  if (!form.nombre.trim() || !form.clave.trim()) {
    showToast('Nombre y clave son obligatorios.', 'error'); return
  }
  guardando.value = true
  showToast('Guardando...', 'loading')
  try {
    const payload = {
      nombre: form.nombre.trim(),
      clave: form.clave.trim().toLowerCase().replace(/\s+/g, '_'),
      icono: form.icono,
      descripcion: form.descripcion.trim() || null,
    }
    let error
    if (modal.editando) {
      ;({ error } = await supabase.from('condiciones_medicas').update(payload).eq('id', modal.id))
    } else {
      ;({ error } = await supabase.from('condiciones_medicas').insert(payload))
    }
    if (error) throw error
    showToast(modal.editando ? 'Padecimiento actualizado' : 'Padecimiento creado', 'success')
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
    const { error } = await supabase.from('condiciones_medicas').delete().eq('id', confirmDelete.value.id)
    if (error) throw error
    showToast('Padecimiento eliminado', 'info')
    confirmDelete.value = null
    cargar()
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    eliminando.value = false
  }
}

function abrirRegla(cond) {
  Object.assign(reglaForm, { campo_nutriente: '', color: '', umbral_min: null, umbral_max: null, descripcion: '', prioridad: 1 })
  modalRegla.condId = cond.id
  modalRegla.condNombre = cond.nombre
  modalRegla.open = true
}

async function guardarRegla() {
  if (!reglaForm.campo_nutriente || !reglaForm.color) {
    showToast('Elige el nutriente y el nivel.', 'error'); return
  }
  guardandoRegla.value = true
  showToast('Guardando regla...', 'loading')
  try {
    const { error } = await supabase.from('reglas_semaforo').insert({
      condicion_id: modalRegla.condId,
      campo_nutriente: reglaForm.campo_nutriente,
      color: reglaForm.color,
      umbral_min: reglaForm.umbral_min === '' ? null : reglaForm.umbral_min,
      umbral_max: reglaForm.umbral_max === '' ? null : reglaForm.umbral_max,
      descripcion: reglaForm.descripcion || null,
      prioridad: reglaForm.prioridad || 1,
    })
    if (error) throw error
    showToast('Regla agregada', 'success')
    modalRegla.open = false
    cargar()
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    guardandoRegla.value = false
  }
}

async function eliminarRegla(r) {
  const { error } = await supabase.from('reglas_semaforo').delete().eq('id', r.id)
  if (!error) { showToast('Regla eliminada', 'info'); cargar() }
}

onMounted(cargar)
</script>

<style scoped>
.regla { border-radius: 8px; padding: 4px 4px 4px 12px; min-height: 48px; } .regla .ib { color: inherit; } .ini { align-self: flex-start; }
.elegido { background: var(--brand); color: var(--on); } .elegido:hover:enabled { background: var(--brand-d); } .nivel { flex: 1; min-width: 150px; }
</style>
