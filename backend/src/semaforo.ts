export type Color = 'verde' | 'amarillo' | 'rojo'
export type Resultado = Color | 'sin_informacion'

export const CAMPOS = [
  'sodio_mg', 'azucar_g', 'indice_glucemico', 'contiene_gluten',
  'energia_kcal', 'lipidos_g', 'colesterol_mg',
] as const
export type Campo = (typeof CAMPOS)[number]

/** null significa "no se sabe", nunca cero. */
export type Alimento = Partial<Record<Exclude<Campo, 'contiene_gluten'>, number | null>> & {
  contiene_gluten?: boolean | null
}

/**
 * Fila de reglas_semaforo. Aplica cuando valor > umbral_min y valor <= umbral_max;
 * un umbral vacío no limita. Para contiene_gluten los umbrales se ignoran:
 * la regla aplica cuando el alimento contiene gluten.
 */
export interface Regla {
  condicion: string
  campo_nutriente: Campo
  color: Color
  umbral_min: number | null
  umbral_max: number | null
}

export interface Clasificacion {
  color: Resultado
  motivos: { condicion: string; campo: Campo; color: Color }[]
  /** Datos que una regla necesitaba y el alimento no tiene. */
  faltantes: { condicion: string; campo: Campo }[]
}

// Desconocer un dato pesa más que "moderar": no se puede afirmar que sea seguro.
const PESO: Record<Resultado, number> = { verde: 0, amarillo: 1, sin_informacion: 2, rojo: 3 }

export function peor(colores: Resultado[]): Resultado {
  if (!colores.length) return 'sin_informacion'
  return colores.reduce((a, b) => (PESO[b] > PESO[a] ? b : a))
}

function aplica(regla: Regla, valor: number | boolean): boolean {
  if (typeof valor === 'boolean') return valor
  return (regla.umbral_min === null || valor > regla.umbral_min)
    && (regla.umbral_max === null || valor <= regla.umbral_max)
}

/** Clasifica un alimento para los padecimientos del paciente. */
export function clasificarAlimento(alimento: Alimento, condiciones: string[], reglas: Regla[]): Clasificacion {
  const motivos: Clasificacion['motivos'] = []
  const faltantes: Clasificacion['faltantes'] = []
  const colores: Resultado[] = []

  for (const condicion of new Set(condiciones)) {
    const propias = reglas.filter(r => r.condicion === condicion)
    const campos = new Set(propias.map(r => r.campo_nutriente))
    let conocidos = 0
    let color: Resultado = 'verde'

    for (const campo of campos) {
      const valor = alimento[campo]
      if (valor === null || valor === undefined) {
        faltantes.push({ condicion, campo })
        continue
      }
      conocidos++
      for (const regla of propias) {
        if (regla.campo_nutriente !== campo || !aplica(regla, valor)) continue
        if (regla.color !== 'verde') motivos.push({ condicion, campo, color: regla.color })
        color = peor([color, regla.color])
      }
    }
    // Un padecimiento sin reglas, o sin ningún dato conocido, no se puede evaluar.
    colores.push(conocidos ? color : 'sin_informacion')
  }

  return { color: condiciones.length ? peor(colores) : 'verde', motivos, faltantes }
}

/** El color de una receta es el de su peor ingrediente; null es un ingrediente no encontrado. */
export function clasificarReceta(ingredientes: (Alimento | null)[], condiciones: string[], reglas: Regla[]): Resultado {
  return peor(ingredientes.map(i =>
    i ? clasificarAlimento(i, condiciones, reglas).color : 'sin_informacion'))
}
