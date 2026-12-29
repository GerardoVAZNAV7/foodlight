<template>
  <div class="pag">
    <div class="cab">
      <div class="col g4">
        <h1>Recetas</h1>
        <p v-if="store.hasProfile" class="mut">Tu meta es de {{ num(tdee) }} kcal al día</p>
      </div>
      <div v-if="padecimientos.length" class="row g8 wrap"><Padecimiento v-for="k in padecimientos" :key="k" :clave="k" /></div>
    </div>

    <Vacio v-if="!store.hasProfile" icono="user" titulo="Completa tu perfil">
      Necesitamos tus datos y padecimientos para mostrarte recetas que puedas comer.
      <template #accion><router-link to="/perfil" class="bt pri">Ir a mi perfil</router-link></template>
    </Vacio>

    <template v-else>
      <div class="row btw g12 wrap">
        <Segmentos :model-value="mealTab" :opciones="COMIDAS" nombre="Tiempo de comida" @update:model-value="switchTab" />
        <button type="button" class="bt" :class="soloFavoritas ? 'pri' : 'sec'" :aria-pressed="soloFavoritas" @click="soloFavoritas = !soloFavoritas"><Icono n="heart" :s="18" />Solo favoritas</button>
      </div>

      <Vacio v-if="loading" cargando>Cargando recetas...</Vacio>
      <Vacio v-else-if="error" icono="triangle-alert" titulo="No se pudieron cargar las recetas">
        Revisa tu conexión a internet.
        <template #accion><button type="button" class="bt pri" @click="loadRecetas(mealTab)">Reintentar</button></template>
      </Vacio>
      <Vacio v-else-if="!visibles.length" :icono="soloFavoritas ? 'heart' : 'utensils'" :titulo="soloFavoritas ? 'Sin favoritas en este tiempo de comida' : 'Sin recetas en este tiempo de comida'">
        <template v-if="soloFavoritas">Marca el corazón de una receta para guardarla aquí.</template>
        <template v-else-if="ocultas">Todas tienen ingredientes que debes evitar según tu perfil.</template>
        <template v-else>Todavía no hay recetas dadas de alta.</template>
      </Vacio>

      <div v-else class="rejilla recetas">
        <article v-for="r in visibles" :key="r.id" class="pn np receta">
          <button type="button" class="abre" @click="openRecipe(r)">
            <span class="pic"><Icono :n="comida(r.tipo_comida).icono" :s="40" /><img v-if="r.imagen_url" :src="r.imagen_url" alt="" loading="lazy" @error="ocultaImagen" /></span>
            <span class="cuerpo">
              <b class="nombre">{{ r.nombre }}</b>
              <span class="s mut desc">{{ r.descripcion }}</span>
              <span class="row g12 wrap s"><span class="row g6"><Icono n="clock" :s="16" />{{ r.tiempo_min }} min</span><span class="row g6"><Icono n="users" :s="16" />{{ r.porciones }} {{ r.porciones == 1 ? 'porción' : 'porciones' }}</span></span>
              <Nivel :color="colorReceta(r)" />
            </span>
          </button>
          <button type="button" class="ib fav" :class="{ si: favoritosIds.has(r.id) }" :aria-pressed="favoritosIds.has(r.id)" :aria-label="(favoritosIds.has(r.id) ? 'Quitar de favoritas: ' : 'Guardar en favoritas: ') + r.nombre" @click="toggleFavorito(r)"><Icono n="heart" /></button>
        </article>
      </div>
      <p v-if="ocultas && visibles.length && !loading" class="s mut">{{ ocultas === 1 ? 'Ocultamos 1 receta porque tiene' : `Ocultamos ${ocultas} recetas porque tienen` }} ingredientes que debes evitar.</p>
    </template>

    <Hoja :abierta="!!selectedRecipe" :titulo="selectedRecipe?.nombre" @cerrar="selectedRecipe = null">
      <template v-if="selectedRecipe">
        <span v-if="selectedRecipe.imagen_url" class="pic foto"><Icono n="utensils" :s="40" /><img :src="selectedRecipe.imagen_url" alt="" @error="ocultaImagen" /></span>
        <p v-if="selectedRecipe.descripcion">{{ selectedRecipe.descripcion }}</p>
        <div class="row g16 wrap"><Nivel :color="colorReceta(selectedRecipe)" /><span class="row g6"><Icono n="clock" :s="18" />{{ selectedRecipe.tiempo_min }} min</span><span class="row g6"><Icono n="users" :s="18" />{{ selectedRecipe.porciones }} {{ selectedRecipe.porciones == 1 ? 'porción' : 'porciones' }}</span></div>
        <section v-if="selectedRecipe.ingredientes.length" class="col g8">
          <h3>Ingredientes</h3>
          <ul class="pn np"><li v-for="ing in selectedRecipe.ingredientes" :key="ing.id" class="li">
            <Forma v-if="ing._alimento" :color="ingColor(ing)" /><Icono v-else n="info" class="mut" />
            <span class="fx">{{ ing._alimento?.nombre || ing.notas }}</span><span class="mut">{{ num(ing.cantidad) }} {{ ing.unidad || 'g' }}</span>
          </li></ul>
        </section>
        <section v-if="parsedSteps(selectedRecipe.instrucciones).length" class="col g8">
          <h3>Preparación</h3>
          <ol class="pasos"><li v-for="(p, i) in parsedSteps(selectedRecipe.instrucciones)" :key="i">{{ p }}</li></ol>
        </section>
      </template>
    </Hoja>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { supabase } from '@/services/supabase'
import { useFoodData } from '@/composables/useFoodData'
import { COMIDAS, activos, comida, num } from '@/utils/etiquetas'
import Icono from '@/components/Icono.vue'
import Forma from '@/components/Forma.vue'
import Nivel from '@/components/Nivel.vue'
import Hoja from '@/components/Hoja.vue'
import Vacio from '@/components/Vacio.vue'
import Segmentos from '@/components/Segmentos.vue'
import Padecimiento from '@/components/Padecimiento.vue'

const store = useUserStore()
const { getAlimentos, clasificarAlimento } = useFoodData()

const mealTab       = ref('desayuno')
const selectedRecipe = ref(null)
const recetas       = ref([])
const loading       = ref(false)
const error         = ref(null)

// IDs de recetas favoritas del usuario (Set para O(1) lookup)
const favoritosIds  = ref(new Set())

const soloFavoritas = ref(false)
const ocultas       = ref(0)   // recetas con algún ingrediente rojo

const padecimientos = computed(() => activos(store.profile?.condiciones))

const tdee = computed(() => {
  if (store.profile?.dieta?.kcal_objetivo) return store.profile.dieta.kcal_objetivo
  const { peso, estatura, edad, sexo } = store.profile || {}
  if (!peso || !estatura || !edad || !sexo) return 2000
  const tmb = sexo === 'M'
    ? Math.round(10 * peso + 6.25 * estatura - 5 * edad + 5)
    : Math.round(10 * peso + 6.25 * estatura - 5 * edad - 161)
  return Math.round(tmb * parseFloat(store.profile?.actividad || 1.375))
})

const visibles = computed(() =>
  soloFavoritas.value ? recetas.value.filter(r => favoritosIds.value.has(r.id)) : recetas.value
)

// ── Color semáforo de un ingrediente ───────────────────────────────────────
function ingColor(ing) {
  if (!ing._alimento) return 'verde'
  return clasificarAlimento(ing._alimento, store.profile?.condiciones || {})
}

// ── Color de la receta: el de su peor ingrediente ──────────────────────────
function colorReceta(receta) {
  const colores = receta.ingredientes.map(ingColor)
  return colores.includes('rojo') ? 'rojo' : colores.includes('amarillo') ? 'amarillo' : 'verde'
}

// ── Cargar favoritos del usuario ────────────────────────────────────────────
async function loadFavoritos() {
  const userId = store.authUser?.id
  if (!userId) return
  const { data } = await supabase
    .from('favoritos_recetas')
    .select('receta_id')
    .eq('usuario_id', userId)
  favoritosIds.value = new Set((data || []).map(f => f.receta_id))
}

// ── Toggle favorito ─────────────────────────────────────────────────────────
async function toggleFavorito(recipe) {
  const userId = store.authUser?.id
  if (!userId) return
  const isFav = favoritosIds.value.has(recipe.id)

  // Optimistic update
  const newSet = new Set(favoritosIds.value)
  if (isFav) {
    newSet.delete(recipe.id)
    favoritosIds.value = newSet
    await supabase
      .from('favoritos_recetas')
      .delete()
      .eq('usuario_id', userId)
      .eq('receta_id', recipe.id)
  } else {
    newSet.add(recipe.id)
    favoritosIds.value = newSet
    await supabase
      .from('favoritos_recetas')
      .insert({ usuario_id: userId, receta_id: recipe.id })
  }
}

// ── Cargar recetas ──────────────────────────────────────────────────────────
async function loadRecetas(tipo) {
  loading.value = true
  error.value   = null
  recetas.value = []
  ocultas.value = 0

  try {
    const { data: recetasData, error: recetasErr } = await supabase
      .from('recetas')
      .select('*')
      .eq('activa', true)
      .eq('tipo_comida', tipo)
      .order('id')

    if (recetasErr) throw recetasErr
    if (!recetasData?.length) return

    const ids = recetasData.map(r => r.id)
    const { data: ingredientesData, error: ingErr } = await supabase
      .from('receta_ingredientes')
      .select('*')
      .in('receta_id', ids)
      .order('id')

    if (ingErr) throw ingErr

    const alimentos = new Map((await getAlimentos()).map(a => [a.id, a]))

    // Enriquecer ingredientes con su alimento
    const ingEnriquecidos = (ingredientesData || []).map(ing => ({ ...ing, _alimento: alimentos.get(ing.alimento_id) || null }))

    // Agrupar por receta
    const ingPorReceta = {}
    for (const ing of ingEnriquecidos) {
      if (!ingPorReceta[ing.receta_id]) ingPorReceta[ing.receta_id] = []
      ingPorReceta[ing.receta_id].push(ing)
    }

    const recetasCombinadas = recetasData.map(r => ({
      ...r,
      ingredientes: ingPorReceta[r.id] || [],
    }))

    if (tipo !== mealTab.value) return   // ya se eligió otro tiempo de comida
    recetas.value = padecimientos.value.length ? recetasCombinadas.filter(r => colorReceta(r) !== 'rojo') : recetasCombinadas
    ocultas.value = recetasCombinadas.length - recetas.value.length

  } catch (e) {
    console.error('Error cargando recetas:', e)
    error.value = 'No se pudieron cargar las recetas. Verifica tu conexión.'
  } finally {
    loading.value = false
  }
}

function switchTab(tipo) {
  mealTab.value = tipo
  loadRecetas(tipo)
}

function openRecipe(recipe) { selectedRecipe.value = recipe }

function parsedSteps(instrucciones) {
  if (!instrucciones) return []
  return instrucciones.split(/\d+\.\s+/).map(s => s.trim()).filter(Boolean)
}

function ocultaImagen(e) { e.target.style.display = 'none' }

onMounted(async () => {
  if (store.hasProfile) {
    await loadFavoritos()
    loadRecetas(mealTab.value)
  }
})
</script>

<style scoped>
.receta { position: relative; } .abre { display: flex; flex-direction: column; height: 100%; } .abre:focus-visible { outline-offset: -3px; }
.abre .pic { height: 168px; width: 100%; } .foto { height: 220px; border-radius: 10px; flex: none; }
.cuerpo { padding: 16px 20px 20px; display: flex; flex-direction: column; gap: 10px; align-items: flex-start; flex: 1; } .cuerpo > :last-child { margin-top: auto; }
.nombre { font-size: 18px; line-height: 24px; } .desc { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.fav { position: absolute; top: 10px; right: 10px; background: var(--sf); border: 1px solid var(--ln); } .fav.si { color: var(--r); } .fav.si :deep(path) { fill: currentColor; }
.pasos { list-style: decimal; padding-left: 24px; display: flex; flex-direction: column; gap: 8px; }
@media (max-width: 599px) {
  .abre { flex-direction: row; } .abre .pic { width: 112px; height: auto; flex: none; } .cuerpo { padding: 14px; } .cuerpo .nombre { padding-right: 40px; font-size: 17px; }
}
</style>
