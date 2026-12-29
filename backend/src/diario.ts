import type { FastifyInstance } from 'fastify'
import type { BaseDatos } from './bd.js'
import { COMIDA, entero, fecha, idEntero, idUuid, numero, objeto, rangoFechas, texto } from './esquemas.js'
import { ErrorApi, noEncontrado, type Permisos } from './sesion.js'
import { crear, quitar } from './tablas.js'

interface Rango { desde: string; hasta: string }
const DIA = 86_400_000

export function rutasDiario(app: FastifyInstance, bd: BaseDatos, permisos: Permisos) {
  async function leer(donde: string, id: string, { desde, hasta }: Rango) {
    const dias = (Date.parse(hasta) - Date.parse(desde)) / DIA
    if (dias < 0 || dias > 3660) throw new ErrorApi(400, 'Revisa las fechas: el inicio debe ir antes del fin.')
    return (await bd.query(`SELECT d.* FROM diario_alimenticio d JOIN perfiles p ON p.id = d.user_id
      WHERE ${donde} AND d.fecha BETWEEN $2 AND $3 ORDER BY d.fecha, d.created_at, d.id`, [id, desde, hasta])).rows
  }

  app.get<{ Querystring: Rango }>('/api/diario', { schema: { querystring: rangoFechas } }, async peticion =>
    leer('d.user_id = $1', (await permisos.usuario(peticion)).id, peticion.query))

  app.post<{ Body: Record<string, unknown> }>('/api/diario', {
    schema: {
      body: objeto({
        fecha, tipo_comida: COMIDA, origen: { enum: ['alimento', 'receta'] },
        alimento_nombre: texto(300), alimento_kcal: numero, alimento_prot: numero, alimento_carbs: numero, alimento_grasas: numero,
        alimento_fibra: numero, alimento_sodio: numero, alimento_azucar: numero, alimento_ig: numero,
        contiene_gluten: { type: ['boolean', 'null'] }, color_semaforo: { enum: ['verde', 'amarillo', 'rojo', null] }, cantidad_g: numero,
        receta_id: entero, receta_nombre: texto(300), receta_kcal: numero, receta_porciones: numero, notas: texto(1000),
      }, ['fecha', 'tipo_comida', 'origen']),
    },
  }, async (peticion, respuesta) => {
    const u = await permisos.usuario(peticion)
    respuesta.status(201)
    return crear(bd, 'diario_alimenticio', { ...peticion.body, user_id: u.id })
  })

  app.delete<{ Params: { id: number } }>('/api/diario/:id', { schema: { params: idEntero } }, async (peticion, respuesta) => {
    const u = await permisos.usuario(peticion)
    if (!await quitar(bd, 'diario_alimenticio', { id: peticion.params.id, user_id: u.id })) throw noEncontrado('Ese registro')
    return respuesta.status(204).send()
  })

  // Registros de todos los pacientes del especialista, para su panel.
  app.get<{ Querystring: Rango }>('/api/pacientes/diario', { schema: { querystring: rangoFechas } }, async peticion =>
    leer('p.especialista_id = $1 AND NOT p.especialista', (await permisos.especialista(peticion)).id, peticion.query))

  app.get<{ Params: { id: string }; Querystring: Rango }>('/api/pacientes/:id/diario', { schema: { params: idUuid, querystring: rangoFechas } }, async peticion => {
    await permisos.deSuPaciente(peticion, peticion.params.id)
    return leer('d.user_id = $1', peticion.params.id, peticion.query)
  })
}
