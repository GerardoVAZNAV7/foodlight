import type { BaseDatos } from './bd.js'

type Datos = Record<string, unknown>
const comillas = (c: string) => `"${c}"`

/**
 * INSERT y UPDATE con las columnas del objeto. Los nombres de columna salen de los esquemas
 * de cada ruta, que rechazan cualquier otro campo; los valores siempre van como parámetros.
 */
export async function crear<T = { id: number }>(bd: BaseDatos, tabla: string, datos: Datos): Promise<T> {
  const c = Object.keys(datos)
  const { rows } = await bd.query<T>(
    `INSERT INTO ${tabla} (${c.map(comillas).join(', ')}) VALUES (${c.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`, Object.values(datos))
  return rows[0]!
}

export async function cambiar<T = { id: number }>(bd: BaseDatos, tabla: string, donde: Datos, datos: Datos): Promise<T | undefined> {
  const c = Object.keys(datos)
  const f = Object.keys(donde)
  const { rows } = await bd.query<T>(
    `UPDATE ${tabla} SET ${c.map((k, i) => `${comillas(k)} = $${i + 1}`).join(', ')}
     WHERE ${f.map((k, i) => `${comillas(k)} = $${c.length + i + 1}`).join(' AND ')} RETURNING *`, [...Object.values(datos), ...Object.values(donde)])
  return rows[0]
}

export async function quitar(bd: BaseDatos, tabla: string, donde: Datos): Promise<boolean> {
  const f = Object.keys(donde)
  const { rows } = await bd.query(
    `DELETE FROM ${tabla} WHERE ${f.map((k, i) => `${comillas(k)} = $${i + 1}`).join(' AND ')} RETURNING 1`, Object.values(donde))
  return rows.length > 0
}
