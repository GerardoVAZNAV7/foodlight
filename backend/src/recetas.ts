import type { FastifyInstance } from 'fastify'
import type { BaseDatos } from './bd.js'
import { COMIDA, idEntero, logico, numero, objeto, obligatorio, texto } from './esquemas.js'
import { noEncontrado, type Permisos } from './sesion.js'
import { cambiar, quitar } from './tablas.js'

const CAMPOS = {
  nombre: obligatorio(200), descripcion: texto(2000), instrucciones: texto(10000), tipo_comida: COMIDA,
  porciones: { type: 'number', exclusiveMinimum: 0, maximum: 1000 }, tiempo_min: { type: ['integer', 'null'], minimum: 0, maximum: 10000 },
  // Solo https: esta dirección termina en la página de otras personas.
  imagen_url: { anyOf: [{ type: 'string', maxLength: 1000, pattern: '^https://' }, { type: 'null' }] }, activa: logico,
}
const INGREDIENTES = {
  type: 'array', minItems: 1, maxItems: 100,
  items: objeto({ alimento_id: { type: 'integer', minimum: 1 }, cantidad: { ...numero, type: 'number' }, unidad: obligatorio(50), notas: texto(500) },
    ['alimento_id', 'cantidad', 'unidad']),
}
const RECETA = objeto({ ...CAMPOS, ingredientes: INGREDIENTES }, ['nombre', 'tipo_comida', 'porciones', 'ingredientes'])
type Receta = Record<string, unknown> & { ingredientes: object[] }

const COLUMNAS = ['nombre', 'descripcion', 'instrucciones', 'tipo_comida', 'porciones', 'tiempo_min', 'imagen_url', 'activa']
const INSERTAR_INGREDIENTES = `INSERT INTO receta_ingredientes (receta_id, alimento_id, cantidad, unidad, notas)
  SELECT r.id, i.alimento_id, i.cantidad, i.unidad, i.notas
  FROM r, json_to_recordset($9::json) AS i(alimento_id int, cantidad numeric, unidad text, notas text)`
const valores = ({ ingredientes, ...r }: Receta) =>
  [...COLUMNAS.map(c => r[c] ?? (c === 'activa' ? true : null)), JSON.stringify(ingredientes)]

/** Cada receta trae sus ingredientes, y cada ingrediente los datos de su alimento. */
const LEER = `SELECT r.*, coalesce((SELECT json_agg(json_build_object('id', i.id, 'alimento_id', i.alimento_id, 'cantidad', i.cantidad,
    'unidad', i.unidad, 'notas', i.notas, 'alimento', to_json(a)) ORDER BY i.id)
  FROM receta_ingredientes i JOIN alimentos a ON a.id = i.alimento_id WHERE i.receta_id = r.id), '[]'::json) AS ingredientes FROM recetas r`

export function rutasRecetas(app: FastifyInstance, bd: BaseDatos, permisos: Permisos) {
  // El paciente solo recibe las activas; el especialista también las pausadas.
  app.get('/api/recetas', async peticion => {
    const u = await permisos.usuario(peticion)
    return (await bd.query(`${LEER} WHERE r.activa OR $1 ORDER BY r.nombre, r.id`, [u.especialista])).rows
  })

  app.get<{ Params: { id: number } }>('/api/recetas/:id', { schema: { params: idEntero } }, async peticion => {
    const u = await permisos.usuario(peticion)
    const { rows } = await bd.query(`${LEER} WHERE r.id = $1 AND (r.activa OR $2)`, [peticion.params.id, u.especialista])
    if (!rows.length) throw noEncontrado('Esa receta')
    return rows[0]
  })

  // Receta e ingredientes van en una sola instrucción: se guarda todo o nada.
  app.post<{ Body: Receta }>('/api/recetas', { schema: { body: RECETA } }, async (peticion, respuesta) => {
    await permisos.especialista(peticion)
    const { rows } = await bd.query(`WITH r AS (
        INSERT INTO recetas (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id
      ), ing AS (${INSERTAR_INGREDIENTES}) SELECT id FROM r`, valores(peticion.body))
    respuesta.status(201)
    return rows[0]
  })

  app.put<{ Params: { id: number }; Body: Receta }>('/api/recetas/:id', { schema: { params: idEntero, body: RECETA } }, async peticion => {
    await permisos.especialista(peticion)
    // DELETE ve los ingredientes de antes de la instrucción, así que no toca los nuevos.
    const { rows } = await bd.query(`WITH r AS (
        UPDATE recetas SET ${COLUMNAS.map((c, i) => `${c} = $${i + 1}`).join(', ')}, updated_at = now() WHERE id = $10 RETURNING id
      ), viejos AS (DELETE FROM receta_ingredientes WHERE receta_id = $10), ing AS (${INSERTAR_INGREDIENTES}) SELECT id FROM r`,
      [...valores(peticion.body), peticion.params.id])
    if (!rows.length) throw noEncontrado('Esa receta')
    return rows[0]
  })

  app.patch<{ Params: { id: number }; Body: { activa: boolean } }>('/api/recetas/:id', {
    schema: { params: idEntero, body: objeto({ activa: logico }, ['activa']) },
  }, async peticion => {
    await permisos.especialista(peticion)
    const receta = await cambiar(bd, 'recetas', { id: peticion.params.id }, { ...peticion.body, updated_at: new Date() })
    if (!receta) throw noEncontrado('Esa receta')
    return receta
  })

  app.delete<{ Params: { id: number } }>('/api/recetas/:id', { schema: { params: idEntero } }, async (peticion, respuesta) => {
    await permisos.especialista(peticion)
    if (!await quitar(bd, 'recetas', { id: peticion.params.id })) throw noEncontrado('Esa receta')
    return respuesta.status(204).send()
  })

  app.get('/api/favoritos', async peticion => {
    const u = await permisos.usuario(peticion)
    return (await bd.query<{ receta_id: number }>('SELECT receta_id FROM favoritos_recetas WHERE usuario_id = $1', [u.id])).rows.map(f => f.receta_id)
  })
  app.put<{ Params: { id: number } }>('/api/favoritos/:id', { schema: { params: idEntero } }, async (peticion, respuesta) => {
    const u = await permisos.usuario(peticion)
    await bd.query('INSERT INTO favoritos_recetas (usuario_id, receta_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [u.id, peticion.params.id])
    return respuesta.status(204).send()
  })
  app.delete<{ Params: { id: number } }>('/api/favoritos/:id', { schema: { params: idEntero } }, async (peticion, respuesta) => {
    const u = await permisos.usuario(peticion)
    await quitar(bd, 'favoritos_recetas', { usuario_id: u.id, receta_id: peticion.params.id })
    return respuesta.status(204).send()
  })
}
