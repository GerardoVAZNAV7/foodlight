export interface DatosPersona {
  sexo: 'M' | 'F'
  pesoKg: number
  tallaCm: number
  edad: number
  actividad: number
}

/** Calorías diarias estimadas (Mifflin-St Jeor por factor de actividad). */
export function caloriasDiarias(p: DatosPersona): number {
  const basal = 10 * p.pesoKg + 6.25 * p.tallaCm - 5 * p.edad + (p.sexo === 'M' ? 5 : -161)
  return Math.round(basal * p.actividad)
}

export function condicionPorPeso(pesoKg: number, tallaCm: number): 'obesidad' | 'sobrepeso' | null {
  const imc = pesoKg / (tallaCm / 100) ** 2
  if (imc >= 30) return 'obesidad'
  return imc >= 25 ? 'sobrepeso' : null
}

/**
 * Los nutrientes de la tabla corresponden a la porción (peso_neto_g), no a 100 g.
 * Sin dato o sin peso de porción devuelve null para no inventar un valor.
 */
export function nutrienteEnGramos(valorPorcion: number | null, pesoPorcionG: number | null, gramos: number): number | null {
  if (valorPorcion === null || !pesoPorcionG) return null
  return Math.round((valorPorcion * gramos / pesoPorcionG) * 10) / 10
}

/** Porcentaje real de la meta: puede pasar de 100 para poder avisar del exceso. */
export function porcentajeDeMeta(consumidas: number, meta: number): number {
  return Math.round((consumidas / meta) * 100)
}
