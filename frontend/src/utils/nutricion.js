// Los valores de un alimento son por porción: "1/2 taza" que pesa peso_neto_g gramos.
const numero = texto => {
  const [a, b] = String(texto ?? '').trim().split('/').map(parseFloat)
  return b ? a / b : a
}
const unidad = t => (t || 'g').trim().toLowerCase().replace(/^pz$/, 'pieza').replace(/s$/, '')

/** Cuántas porciones del alimento son `cantidad` de `u`. */
export function porciones(alimento, cantidad, u) {
  const cant = parseFloat(cantidad) || 0
  const pide = unidad(u)
  if (pide === 'al gusto') return 0
  if (pide === unidad(alimento.unidad)) return cant / (numero(alimento.cantidad_sugerida) || 1)
  if (pide === 'g' || pide === 'ml') return cant / (parseFloat(alimento.peso_neto_g) || 100)
  return cant // medida sin equivalencia en el catálogo: se cuenta como una porción
}
