import type { FastifyInstance } from 'fastify'
import type { BaseDatos } from './bd.js'
import { idEntero, objeto, obligatorio, texto } from './esquemas.js'
import { ErrorApi, noEncontrado, type Permisos } from './sesion.js'
import { cambiar, crear, quitar } from './tablas.js'

const CONDICION = objeto({
  nombre: obligatorio(100), clave: { type: 'string', pattern: '^[\\p{Ll}\\d_]{2,50}$' }, icono: texto(50), descripcion: texto(1000),
}, ['nombre', 'clave'])
// Las pantallas y el semáforo las buscan por esta clave.
const BASICAS = ['celiaquía', 'hipertension', 'diabetes_t2', 'obesidad', 'sobrepeso']

const umbral = { type: ['number', 'null'], minimum: 0, maximum: 1e6 }
const REGLA = objeto({
  condicion_id: { type: 'integer', minimum: 1 },
  campo_nutriente: { enum: ['sodio_mg', 'azucar_g', 'indice_glucemico', 'contiene_gluten', 'energia_kcal', 'lipidos_g', 'colesterol_mg', 'ag_saturados_g', 'etanol_g'] },
  color: { enum: ['verde', 'amarillo', 'rojo'] }, umbral_min: umbral, umbral_max: umbral,
  descripcion: texto(500), prioridad: { type: 'integer', minimum: 1, maximum: 100 },
}, ['condicion_id', 'campo_nutriente', 'color'])

export function rutasPadecimientos(app: FastifyInstance, bd: BaseDatos, permisos: Permisos) {
  async function protegerBasica(id: number, claveNueva?: string) {
    const { rows: [c] } = await bd.query<{ clave: string }>('SELECT clave FROM condiciones_medicas WHERE id = $1', [id])
    if (!c) throw noEncontrado('Ese padecimiento')
    if (BASICAS.includes(c.clave) && c.clave !== claveNueva)
      throw new ErrorApi(409, 'El semáforo usa este padecimiento: no se puede eliminar ni cambiar su clave.')
  }

  app.get('/api/condiciones', async peticion => {
    await permisos.usuario(peticion)
    return (await bd.query('SELECT * FROM condiciones_medicas ORDER BY nombre')).rows
  })
  app.post<{ Body: Record<string, unknown> }>('/api/condiciones', { schema: { body: CONDICION } }, async (peticion, respuesta) => {
    await permisos.especialista(peticion)
    respuesta.status(201)
    return crear(bd, 'condiciones_medicas', peticion.body)
  })
  app.put<{ Params: { id: number }; Body: Record<string, unknown> & { clave: string } }>('/api/condiciones/:id', {
    schema: { params: idEntero, body: CONDICION },
  }, async peticion => {
    await permisos.especialista(peticion)
    await protegerBasica(peticion.params.id, peticion.body.clave)
    return cambiar(bd, 'condiciones_medicas', { id: peticion.params.id }, peticion.body)
  })
  app.delete<{ Params: { id: number } }>('/api/condiciones/:id', { schema: { params: idEntero } }, async (peticion, respuesta) => {
    await permisos.especialista(peticion)
    await protegerBasica(peticion.params.id)
    await quitar(bd, 'condiciones_medicas', { id: peticion.params.id })
    return respuesta.status(204).send()
  })

  app.get('/api/reglas', async peticion => {
    await permisos.usuario(peticion)
    return (await bd.query('SELECT * FROM reglas_semaforo ORDER BY prioridad, id')).rows
  })
  app.post<{ Body: Record<string, unknown> }>('/api/reglas', { schema: { body: REGLA } }, async (peticion, respuesta) => {
    await permisos.especialista(peticion)
    respuesta.status(201)
    return crear(bd, 'reglas_semaforo', peticion.body)
  })
  app.delete<{ Params: { id: number } }>('/api/reglas/:id', { schema: { params: idEntero } }, async (peticion, respuesta) => {
    await permisos.especialista(peticion)
    if (!await quitar(bd, 'reglas_semaforo', { id: peticion.params.id })) throw noEncontrado('Esa regla')
    return respuesta.status(204).send()
  })
}
