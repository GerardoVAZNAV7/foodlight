// Fecha local AAAA-MM-DD. toISOString() daría la fecha en UTC: en México, por la tarde ya sería mañana.
export function fechaLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Años cumplidos a partir de "aaaa-mm-dd", o null si falta la fecha. */
export function edad(nacimiento) {
  if (!nacimiento) return null
  const [a, m, d] = nacimiento.split('-').map(Number)
  const hoy = new Date()
  const cumplio = new Date(hoy.getFullYear(), m - 1, d) <= hoy
  return hoy.getFullYear() - a - (cumplio ? 0 : 1)
}
