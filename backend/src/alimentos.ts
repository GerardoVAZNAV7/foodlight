import type { FastifyInstance } from 'fastify'
import type { BaseDatos } from './bd.js'

interface Filtros { buscar?: string; grupo?: number; pagina: number; limite: number }

export function rutasAlimentos(app: FastifyInstance, bd: BaseDatos) {
  app.get<{ Querystring: Filtros }>('/api/alimentos', {
    schema: {
      querystring: {
        type: 'object',
        additionalProperties: false,
        properties: {
          buscar: { type: 'string', maxLength: 100 },
          grupo: { type: 'integer', minimum: 1 },
          pagina: { type: 'integer', minimum: 1, maximum: 100000, default: 1 },
          limite: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
        },
      },
    },
  }, async ({ query: { buscar, grupo, pagina, limite } }) => {
    const donde = `($1::text IS NULL OR strpos(lower(a.nombre), lower($1)) > 0)
               AND ($2::int IS NULL OR a.grupo_id = $2)`
    const filtros = [buscar?.trim() || null, grupo ?? null]
    const [total, filas] = await Promise.all([
      bd.query<{ total: number }>(`SELECT count(*)::int AS total FROM alimentos a WHERE ${donde}`, filtros),
      bd.query(`SELECT a.*, g.nombre AS grupo_nombre
                FROM alimentos a JOIN grupos_alimentos g ON g.id = a.grupo_id
                WHERE ${donde} ORDER BY a.nombre, a.id LIMIT $3 OFFSET $4`,
        [...filtros, limite, (pagina - 1) * limite]),
    ])
    return { total: total.rows[0]?.total ?? 0, pagina, limite, alimentos: filas.rows }
  })

  app.get('/api/grupos-alimentos', async () =>
    (await bd.query('SELECT id, nombre FROM grupos_alimentos ORDER BY nombre')).rows)
}
