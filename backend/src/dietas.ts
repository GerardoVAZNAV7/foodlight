import type { FastifyInstance } from 'fastify'
import type { BaseDatos } from './bd.js'
import { entero, idEntero, idUuid, logico, numero, objeto, obligatorio, texto, uuid } from './esquemas.js'
import { noEncontrado, type Permisos } from './sesion.js'
import { cambiar, crear, quitar } from './tablas.js'

export function rutasDietas(app: FastifyInstance, bd: BaseDatos, permisos: Permisos) {
  const CAMPOS = {
    nombre: obligatorio(150), descripcion: texto(2000), paciente_id: { anyOf: [uuid, { type: 'null' }] },
    kcal_objetivo: numero, duracion_dias: entero, prot_g: numero, carbs_g: numero, grasas_g: numero, fibra_g: numero,
    notas: texto(5000), activa: logico,
  }
  type Dieta = Record<string, unknown> & { paciente_id?: string | null }

  // El paciente ve las suyas; el especialista, las que creó.
  app.get('/api/dietas', async peticion => {
    const u = await permisos.usuario(peticion)
    return (await bd.query(`SELECT * FROM dietas WHERE ${u.especialista ? 'especialista_id' : 'paciente_id'} = $1 ORDER BY created_at DESC, id DESC`, [u.id])).rows
  })

  app.get<{ Params: { id: string } }>('/api/pacientes/:id/dietas', { schema: { params: idUuid } }, async peticion => {
    await permisos.deSuPaciente(peticion, peticion.params.id)
    return (await bd.query('SELECT * FROM dietas WHERE paciente_id = $1 ORDER BY created_at DESC, id DESC', [peticion.params.id])).rows
  })

  app.post<{ Body: Dieta }>('/api/dietas', { schema: { body: objeto(CAMPOS, ['nombre']) } }, async (peticion, respuesta) => {
    const { paciente_id } = peticion.body
    const u = paciente_id ? await permisos.deSuPaciente(peticion, paciente_id) : await permisos.especialista(peticion)
    respuesta.status(201)
    return crear(bd, 'dietas', { ...peticion.body, especialista_id: u.id })
  })

  app.patch<{ Params: { id: number }; Body: Dieta }>('/api/dietas/:id', {
    schema: { params: idEntero, body: { ...objeto(CAMPOS), minProperties: 1 } },
  }, async peticion => {
    const { paciente_id } = peticion.body
    const u = paciente_id ? await permisos.deSuPaciente(peticion, paciente_id) : await permisos.especialista(peticion)
    const dieta = await cambiar(bd, 'dietas', { id: peticion.params.id, especialista_id: u.id }, { ...peticion.body, updated_at: new Date() })
    if (!dieta) throw noEncontrado('Esa dieta')
    return dieta
  })

  app.delete<{ Params: { id: number } }>('/api/dietas/:id', { schema: { params: idEntero } }, async (peticion, respuesta) => {
    const u = await permisos.especialista(peticion)
    if (!await quitar(bd, 'dietas', { id: peticion.params.id, especialista_id: u.id })) throw noEncontrado('Esa dieta')
    return respuesta.status(204).send()
  })
}
