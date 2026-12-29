<!-- Cifras y gráficas del reporte: las comparten el paciente y el especialista -->
<template>
  <section class="pn">
    <div class="datos cuatro">
      <Dato titulo="Días registrados">{{ stats.diasConRegistro }} de {{ stats.totalDias }}</Dato>
      <Dato titulo="Promedio diario" :nota="`Meta: ${num(meta)} kcal`">{{ num(stats.promedioKcal) }} kcal</Dato>
      <Dato titulo="Registros" nota="Alimentos y recetas">{{ num(stats.totalEntradas) }}</Dato>
      <Dato titulo="Días en meta" nota="Con un margen de 10%">{{ stats.cumplimientoMeta }}%</Dato>
    </div>
  </section>

  <div class="dos">
    <section class="pn">
      <h2>Calorías por día</h2>
      <div class="col g8">
        <div class="graf" :style="{ gap: hueco }" role="img" :aria-label="`Calorías por día. Promedio de ${num(stats.promedioKcal)} con una meta de ${num(meta)}.`">
          <div v-for="(k, i) in stats.kcalPorDia" :key="stats.fechaLabels[i]" class="barra" :title="`${fecha(stats.fechaLabels[i])}: ${k ? num(k) + ' kcal' : 'sin registro'}`"><div :class="{ alto: k > meta * 1.1 }" :style="{ height: (k / tope) * 100 + '%' }"></div></div>
          <div class="meta" :style="{ bottom: (meta / tope) * 100 + '%' }"></div>
        </div>
        <div class="row btw s mut"><span v-for="f in marcas" :key="f">{{ fecha(f) }}</span></div>
        <div class="row g16 wrap s"><span class="row g8"><i class="raya"></i>Meta: {{ num(meta) }} kcal</span><span v-if="stats.kcalPorDia.some(k => k > meta * 1.1)" class="row g8"><i class="cuadro"></i>Más de 10% arriba de la meta</span></div>
      </div>
    </section>
    <section class="pn">
      <h2>Semáforo del período</h2>
      <Mezcla :valor="stats.semaforo" :conteo="false" :alto="16" />
      <div v-for="(t, k) in NIVELES" :key="k" class="row g12"><Forma :color="k" :s="24" /><span class="fx">{{ t }}</span><b>{{ stats.semaforo[k] }}</b></div>
    </section>
  </div>

  <div class="tres">
    <section v-for="g in grupos" :key="g.titulo" class="pn">
      <h2>{{ g.titulo }}</h2>
      <ul class="col g12">
        <li v-for="f in g.filas" :key="f.t" class="col g4"><span class="row g8"><Forma v-if="f.color" :color="f.color" :s="16" /><span class="fx">{{ f.t }}</span><b>{{ num(f.v) }} {{ g.u(f.v) }}</b></span><div class="prog fina"><div :style="{ width: (f.v / g.max) * 100 + '%' }"></div></div></li>
      </ul>
    </section>
  </div>
</template>
<script setup>
import { computed } from 'vue'
import Dato from './Dato.vue'
import Forma from './Forma.vue'
import Mezcla from './Mezcla.vue'
import { NIVELES, comida, num } from '@/utils/etiquetas'

const props = defineProps({ stats: { type: Object, required: true }, meta: { type: Number, required: true } })

const fecha = f => new Date(f + 'T12:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
const tope = computed(() => Math.max(props.meta, ...props.stats.kcalPorDia) * 1.1)
const hueco = computed(() => (props.stats.kcalPorDia.length > 60 ? '0' : props.stats.kcalPorDia.length > 16 ? '3px' : '12px'))
const marcas = computed(() => {
  const f = props.stats.fechaLabels
  return [...new Set([f[0], f[Math.floor((f.length - 1) / 2)], f[f.length - 1]])]
})
const grupos = computed(() => {
  const s = props.stats
  return [
    { titulo: 'Lo que más se comió', u: v => (v === 1 ? 'vez' : 'veces'), filas: s.topAlimentos.map(a => ({ t: a.nombre, v: a.count, color: a.color })) },
    { titulo: 'Macronutrientes al día', u: () => 'g', filas: [{ t: 'Proteína', v: s.macros.prot }, { t: 'Carbohidratos', v: s.macros.carbs }, { t: 'Grasas', v: s.macros.grasas }] },
    { titulo: 'Calorías por comida', u: () => 'kcal', filas: s.porTipo.map(t => ({ t: comida(t.tipo).label, v: t.kcal })) },
  ].map(g => ({ ...g, max: Math.max(1, ...g.filas.map(f => f.v)) }))
})
</script>
<style scoped>
.graf { position: relative; height: 200px; display: flex; border-bottom: 1px solid var(--mu); }
.barra { flex: 1 1 0; min-width: 0; display: flex; align-items: flex-end; } .barra:hover { background: var(--brand-t); }
.barra div { width: 100%; max-width: 56px; margin: 0 auto; border-radius: 4px 4px 0 0; background: var(--brand); } .barra .alto { background: var(--r); }
.meta { position: absolute; left: 0; right: 0; height: 2px; background: var(--a); pointer-events: none; }
.raya { width: 20px; height: 2px; background: var(--a); } .cuadro { width: 12px; height: 12px; border-radius: 3px; background: var(--r); }
.fina { height: 6px; }
.tres { display: grid; gap: 20px; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); align-items: start; }
</style>
