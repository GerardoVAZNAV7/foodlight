import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'
import type { BaseDatos } from '../src/bd.js'
import { contieneGluten } from './gluten.js'

const leer = (archivo: string): Record<string, string>[] =>
  parse(readFileSync(new URL(`../../frontend/public/data/${archivo}`, import.meta.url)),
    { bom: true, columns: true, skip_empty_lines: true, trim: true })

// Su azúcar supera por mucho a sus carbohidratos: las columnas vienen recorridas.
const AZUCAR_MAL_CAPTURADA = new Set(['Acelga cocida', 'Acelga cruda', 'Chícharo cocido', 'Chícharo crudo con vaina',
  'Chícharo en vaina cocido', 'Haba verde', 'Zanahoria baby (miniatura) cruda', 'Zanahoria picada cruda',
  'Zanahoria rallada cruda'])

export function leerCatalogo() {
  const grupos = leer('grupos_alimentos.csv').map(g => ({ id: Number(g.id), nombre: g.nombre! }))
  const alimentos = leer('alimentos.csv').map(fila => {
    const a: Record<string, string | boolean | null> = {}
    for (const [campo, valor] of Object.entries(fila)) a[campo] = valor === '' ? null : valor
    const nombre = fila.nombre!
    a.contiene_gluten = contieneGluten(nombre, fila.grupo_id!)
    if (AZUCAR_MAL_CAPTURADA.has(nombre)) a.azucar_g = a.indice_glucemico = a.carga_glucemica = null
    return a
  })
  return { grupos, alimentos }
}

/** Carga inicial. No hace nada si ya hay alimentos, para no pisar cambios del nutriólogo. */
export async function cargarCatalogo(bd: BaseDatos): Promise<number> {
  const { rows } = await bd.query<{ n: number }>('SELECT count(*)::int AS n FROM alimentos')
  if (rows[0]!.n > 0) return 0
  const { grupos, alimentos } = leerCatalogo()
  const columnas = Object.keys(alimentos[0]!).join(', ')
  // Una sola instrucción: se carga todo o nada.
  await bd.query(`WITH g AS (
      INSERT INTO grupos_alimentos (id, nombre)
      SELECT id, nombre FROM json_populate_recordset(NULL::grupos_alimentos, $1::json)
    )
    INSERT INTO alimentos (${columnas})
    SELECT ${columnas} FROM json_populate_recordset(NULL::alimentos, $2::json)`,
    [JSON.stringify(grupos), JSON.stringify(alimentos)])
  await bd.query(`SELECT setval(pg_get_serial_sequence('grupos_alimentos', 'id'), (SELECT max(id) FROM grupos_alimentos))`)
  return alimentos.length
}
