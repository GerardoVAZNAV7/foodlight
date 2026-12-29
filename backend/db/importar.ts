/**
 * Copia a Neon el respaldo de Supabase: npx tsx --env-file=.env db/importar.ts respaldo/archivo.json
 * Todo o nada, y se puede repetir: lo que ya existe no se toca.
 */
import { readFileSync } from 'node:fs'
import { crearPool, type BaseDatos } from '../src/bd.js'

type Fila = Record<string, unknown>
export type Respaldo = Record<'usuarios' | 'profiles' | 'condiciones_medicas' | 'usuario_condiciones' | 'recetas' |
  'receta_ingredientes' | 'favoritos_recetas' | 'dietas' | 'diario_alimenticio', Fila[]>

/** En Supabase el primer alimento era el 912; aquí es el 1, en el mismo orden. */
const DESFASE_ALIMENTOS = 911

export async function importar(bd: BaseDatos, r: Respaldo) {
  const copiados: Record<string, number> = {}
  async function insertar(tabla: string, filas: Fila[], columnas = Object.keys(filas[0] ?? {})) {
    if (!filas.length) return
    const lista = columnas.map(c => `"${c}"`).join(', ')
    const { rows } = await bd.query(`INSERT INTO "${tabla}" (${lista})
      SELECT ${lista} FROM json_populate_recordset(NULL::"${tabla}", $1::json) ON CONFLICT DO NOTHING RETURNING 1`, [JSON.stringify(filas)])
    copiados[tabla] = rows.length
  }

  const usuarios = new Set(r.usuarios.map(u => u.id))
  const nombres = new Map(r.profiles.map(p => [p.id, p.nombre]))
  // Sin contraseña: cada persona crea una nueva desde "Olvidé mi contraseña".
  await insertar('user', r.usuarios.map(u => ({
    id: u.id, email: String(u.email).toLowerCase(), emailVerified: !!u.email_confirmed_at,
    name: nombres.get(u.id) || String(u.email).split('@')[0], createdAt: u.created_at, updatedAt: u.created_at,
  })))
  // Primero los especialistas: los pacientes apuntan a ellos.
  await insertar('perfiles', [...r.profiles].sort((a, b) => Number(b.especialista) - Number(a.especialista)))

  const ids = new Map((await bd.query<{ id: number; clave: string }>('SELECT id, clave FROM condiciones_medicas')).rows.map(c => [c.clave, c.id]))
  const claves = new Map(r.condiciones_medicas.map(c => [c.id, c.clave as string]))
  await insertar('usuario_condiciones', r.usuario_condiciones
    .map(c => ({ usuario_id: c.usuario_id, condicion_id: ids.get(claves.get(c.condicion_id)!), activa: c.activa, fecha_inicio: c.fecha_inicio }))
    .filter(c => c.condicion_id))   // "ninguna" no existe aquí: es no tener condiciones

  await insertar('recetas', r.recetas)
  await insertar('receta_ingredientes', r.receta_ingredientes.map(({ created_at: _, ...i }) =>
    ({ ...i, alimento_id: Number(i.alimento_id) - DESFASE_ALIMENTOS })))
  await insertar('favoritos_recetas', r.favoritos_recetas)
  await insertar('dietas', r.dietas)
  // Quedan fuera los registros de cuentas que ya no existen.
  await insertar('diario_alimenticio', r.diario_alimenticio.filter(d => usuarios.has(d.user_id)))

  for (const t of ['recetas', 'receta_ingredientes', 'dietas', 'diario_alimenticio'])
    await bd.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), greatest((SELECT max(id) FROM ${t}), 1))`)
  return copiados
}

const archivo = process.argv[2]
if (import.meta.filename === process.argv[1] && archivo) {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('Falta DATABASE_URL en backend/.env')
  const pool = crearPool(url)
  const cliente = await pool.connect()
  try {
    await cliente.query('BEGIN')
    const copiados = await importar(cliente as unknown as BaseDatos, JSON.parse(readFileSync(archivo, 'utf8')))
    await cliente.query('COMMIT')
    console.log('Copiados:', copiados)
  } catch (e) {
    await cliente.query('ROLLBACK')
    throw e
  } finally {
    cliente.release()
    await pool.end()
  }
}
