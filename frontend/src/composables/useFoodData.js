import { ref } from 'vue'
import { api } from '@/services/api'

// El catálogo es igual para todos: se pide una vez por visita.
let cachedAlimentos = null

export function useFoodData() {
  const loading = ref(false)
  const error   = ref(null)

  /** Todos los alimentos con el nombre de su grupo. `force` los vuelve a pedir. */
  async function getAlimentos(force = false) {
    if (!force && cachedAlimentos) return cachedAlimentos
    loading.value = true
    error.value   = null
    try {
      return cachedAlimentos = await api.get('alimentos/todos')
    } catch (e) {
      error.value = e.message
      throw e
    } finally {
      loading.value = false
    }
  }

  /**
   * Clasifica un alimento en verde / amarillo / rojo
   * según las condiciones del perfil del usuario.
   */
  function clasificarAlimento(alimento, condiciones = {}) {
    const flags = { verde: 0, amarillo: 0, rojo: 0 }

    if (condiciones.celiaquía) {
      // null = no se sabe: ante la duda se evita, nunca se da por seguro
      if (alimento.contiene_gluten === false) flags.verde++
      else flags.rojo++
    }

    if (condiciones.hipertension) {          // ← sin acento
      const sodio = parseFloat(alimento.sodio_mg) || 0
      if (sodio > 400)      flags.rojo++
      else if (sodio > 150) flags.amarillo++
      else                  flags.verde++
    }

    if (condiciones.diabetes_t2) {           // ← clave correcta
      const ig     = parseFloat(alimento.indice_glucemico) || 0
      const azucar = parseFloat(alimento.azucar_g)         || 0
      if (ig > 70 || azucar > 15)     flags.rojo++
      else if (ig > 55 || azucar > 8) flags.amarillo++
      else                            flags.verde++
    }

    if (condiciones.obesidad || condiciones.sobrepeso) {
      const kcal   = parseFloat(alimento.energia_kcal)       || 0
      const grasas = parseFloat(alimento.lipidos_g)          || 0
      const azucar = parseFloat(alimento.azucar_g)           || 0
      const fibra  = parseFloat(alimento.fibra_g)            || 0
      // Basado en NOM-051 (sellos de advertencia)
      if (kcal > 400 || grasas > 20 || azucar > 15) flags.rojo++
      else if (kcal > 250 || grasas > 12 || azucar > 8 || (fibra > 0 && fibra < 3)) flags.amarillo++
      else flags.verde++
    }

    // Sin condiciones → clasificación general por fibra/kcal
    if (!condiciones.celiaquía && !condiciones.hipertension && !condiciones.diabetes_t2 && !condiciones.obesidad && !condiciones.sobrepeso) {
      const fibra = parseFloat(alimento.fibra_g)      || 0
      const kcal  = parseFloat(alimento.energia_kcal) || 0
      if (fibra > 3)  return 'verde'
      if (kcal > 300) return 'amarillo'
      return 'verde'
    }

    if (flags.rojo > 0)     return 'rojo'
    if (flags.amarillo > 0) return 'amarillo'
    return 'verde'
  }

  return { loading, error, getAlimentos, clasificarAlimento }
}