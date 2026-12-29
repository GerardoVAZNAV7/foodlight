// Fecha local AAAA-MM-DD. toISOString() daría la fecha en UTC: en México, por la tarde ya sería mañana.
export function fechaLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
