import type { FastifyInstance } from 'fastify'
import type { BaseDatos } from './bd.js'
import { idEntero, numero, objeto, obligatorio, texto } from './esquemas.js'
import { noEncontrado, type Permisos } from './sesion.js'
import { cambiar, crear, quitar } from './tablas.js'

interface Filtros { buscar?: string; grupo?: number; pagina: number; limite: number }

const ALIMENTO = objeto({
  nombre: obligatorio(200), grupo_id: { type: 'integer', minimum: 1 }, cantidad_sugerida: texto(20), unidad: texto(50),
  ...Object.fromEntries(['peso_bruto_g', 'peso_neto_g', 'energia_kcal', 'proteina_g', 'lipidos_g', 'hidratos_carbono_g', 'azucar_g',
    'fibra_g', 'sodio_mg', 'colesterol_mg', 'indice_glucemico', 'carga_glucemica'].map(c => [c, numero])),
  contiene_gluten: { type: ['boolean', 'null'] },
}, ['nombre', 'grupo_id'])

export function rutasAlimentos(app: FastifyInstance, bd: BaseDatos, permisos: Permisos) {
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

  // El semáforo filtra y cuenta sobre el catálogo completo. Traerlo de Neon tarda varios segundos: se recuerda
  // cinco minutos, o hasta que un especialista lo cambie.
  let catalogo: { hasta: number; filas: Promise<unknown[]> } | null = null
  const olvidarCatalogo = () => { catalogo = null }
  app.get('/api/alimentos/todos', async () => {
    if (!catalogo || catalogo.hasta < Date.now()) {
      const filas = bd.query(`SELECT a.*, g.nombre AS grupo_nombre FROM alimentos a JOIN grupos_alimentos g ON g.id = a.grupo_id
        ORDER BY a.nombre, a.id`).then(r => r.rows)
      filas.catch(olvidarCatalogo)
      catalogo = { hasta: Date.now() + 300_000, filas }
    }
    return catalogo.filas
  })

  app.post<{ Body: Record<string, unknown> }>('/api/alimentos', { schema: { body: ALIMENTO } }, async (peticion, respuesta) => {
    await permisos.especialista(peticion)
    const alimento = await crear(bd, 'alimentos', peticion.body)
    olvidarCatalogo()
    return respuesta.status(201).send(alimento)
  })
  app.put<{ Params: { id: number }; Body: Record<string, unknown> }>('/api/alimentos/:id', { schema: { params: idEntero, body: ALIMENTO } }, async peticion => {
    await permisos.especialista(peticion)
    const alimento = await cambiar(bd, 'alimentos', { id: peticion.params.id }, peticion.body)
    if (!alimento) throw noEncontrado('Ese alimento')
    olvidarCatalogo()
    return alimento
  })
  app.delete<{ Params: { id: number } }>('/api/alimentos/:id', { schema: { params: idEntero } }, async (peticion, respuesta) => {
    await permisos.especialista(peticion)
    if (!await quitar(bd, 'alimentos', { id: peticion.params.id })) throw noEncontrado('Ese alimento')
    olvidarCatalogo()
    return respuesta.status(204).send()
  })

  app.get('/api/grupos-alimentos', async () =>
    (await bd.query('SELECT id, nombre FROM grupos_alimentos ORDER BY nombre')).rows)
}
