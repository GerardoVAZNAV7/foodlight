<template>
  <div class="pag">
    <StatusToast :show="toast.show" :message="toast.message" :type="toast.type" />
    <div class="col g4"><h1>Mi perfil</h1><p class="mut">Tus pacientes ven estos datos</p></div>
    <div class="dos">
      <form class="pn" novalidate @submit.prevent="guardar">
        <div class="campos">
          <div class="field"><label for="en">Nombre</label><input id="en" v-model="form.nombre" class="inp" :class="{ mal: errors.nombre }" @blur="v('nombre')" /><span v-if="errors.nombre" class="hp errt">{{ errors.nombre }}</span></div>
          <div class="field"><label for="ea">Apellidos</label><input id="ea" v-model="form.apellido" class="inp" /></div>
          <div class="field todo"><label for="ee">Especialidad</label><input id="ee" v-model="form.especialidad" class="inp" placeholder="Nutrición clínica" /></div>
          <div class="field"><label for="ec">Cédula profesional</label><input id="ec" v-model="form.cedula" class="inp" /></div>
          <div class="field"><label for="et">Teléfono</label><input id="et" v-model="form.telefono" type="tel" class="inp" /></div>
          <div class="field todo"><label for="ei">Institución o consultorio</label><input id="ei" v-model="form.institucion" class="inp" /></div>
          <div class="field todo"><label for="ed">Presentación</label><textarea id="ed" v-model="form.descripcion" class="inp" rows="4" maxlength="500"></textarea><span class="hp">{{ form.descripcion.length }} de 500 caracteres</span></div>
        </div>
        <div class="row g16 end wrap"><span v-if="isDirty" class="mut" role="status">Tienes cambios sin guardar</span><button type="submit" class="bt pri" :disabled="saving"><Icono v-if="saving" n="loader-circle" class="girar" />{{ saving ? 'Guardando...' : 'Guardar perfil' }}</button></div>
      </form>
      <section class="pn">
        <h2>Cuenta</h2>
        <div class="col g4"><span class="s mut">Correo</span><b class="correo">{{ store.authUser?.email }}</b></div>
        <div class="col g4"><span class="s mut">Tipo de cuenta</span><b>Especialista</b></div>
        <div class="col g4"><span class="s mut">Pacientes asignados</span><b>{{ totalPacientes }}</b></div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, nextTick, onMounted } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { api } from '@/services/api'
import StatusToast from '@/components/StatusToast.vue'
import Icono from '@/components/Icono.vue'

const store = useUserStore()

const saving = ref(false)
const isDirty = ref(false)
const totalPacientes = ref(0)
const toast = reactive({ show: false, message: '', type: 'success' })

const form = reactive({
  nombre: '',
  apellido: '',
  especialidad: '',
  cedula: '',
  telefono: '',
  institucion: '',
  descripcion: '',
})

const errors = reactive({ nombre: '' })

function v(field) {
  if (field === 'nombre') errors.nombre = !form.nombre.trim() ? 'El nombre es requerido.' : ''
}

function showToast(msg, type = 'success') {
  toast.show = false
  setTimeout(() => { toast.message = msg; toast.type = type; toast.show = true }, 50)
}

async function cargarPerfil() {
  const datos = store.profile?._raw || {}
  for (const k of Object.keys(form)) form[k] = datos[k] || ''
  try {
    totalPacientes.value = (await api.get('pacientes')).length
  } catch (e) {
    showToast(e.message, 'error')
  }

  nextTick(() => { isDirty.value = false })
}

async function guardar() {
  v('nombre')
  if (errors.nombre) return
  saving.value = true
  showToast('Guardando...', 'loading')
  try {
    const guardado = await api.put('perfil/especialista', Object.fromEntries(Object.entries(form).map(([k, valor]) => [k, valor.trim()])))

    // Actualizar store
    Object.assign(store.profile, { nombre: guardado.nombre, _raw: guardado })
    isDirty.value = false
    showToast('Perfil guardado', 'success')
  } catch (e) {
    showToast('Error: ' + e.message, 'error')
  } finally {
    saving.value = false
  }
}

watch(form, () => { isDirty.value = true }, { deep: true })

onMounted(cargarPerfil)
</script>

<style scoped>.correo { overflow-wrap: anywhere; }</style>
