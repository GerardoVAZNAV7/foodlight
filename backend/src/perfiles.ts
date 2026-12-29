import type { FastifyInstance } from 'fastify'
import type { BaseDatos } from './bd.js'
import { fecha, idUuid, logico, objeto, obligatorio, texto } from './esquemas.js'
import { condicionPorPeso } from './nutricion.js'
import { noEncontrado, type Permisos } from './sesion.js'
import { cambiar } from './tablas.js'

const DATOS = {
  fecha_nacimiento: fecha,
  sexo: { enum: ['M', 'F'] },
  peso_kg: { type: 'number', minimum: 20, maximum: 300 },
  talla_cm: { type: 'number', minimum: 50, maximum: 250 },
  actividad: { type: 'number', minimum: 1, maximum: 2.5 },
  condiciones: { type: 'object', maxProperties: 100, additionalProperties: logico },
}
type Condiciones = Record<string, boolean>
interface Medidas { fecha_nacimiento?: string; sexo?: string; peso_kg?: number; talla_cm?: number; actividad?: number }

/** Condiciones activas y dieta activa más reciente, junto con el perfil. */
const PERFIL = `SELECT p.*,
    coalesce((SELECT json_object_agg(c.clave, true) FROM usuario_condiciones uc JOIN condiciones_medicas c ON c.id = uc.condicion_id
      WHERE uc.usuario_id = p.id AND uc.activa), '{}'::json) AS condiciones,
    (SELECT to_json(d) FROM dietas d WHERE d.paciente_id = p.id AND d.activa ORDER BY d.created_at DESC, d.id DESC LIMIT 1) AS dieta
  FROM perfiles p`

/** Cambia solo las condiciones que vienen en `elegidas`; las demás se quedan como están. */
async function guardarCondiciones(bd: BaseDatos, usuarioId: string, elegidas: Condiciones) {
  const { rows: [p] } = await bd.query<{ peso_kg: number | null; talla_cm: number | null }>('SELECT peso_kg, talla_cm FROM perfiles WHERE id = $1', [usuarioId])
  const todas = { ...elegidas }
  // Obesidad y sobrepeso salen del peso y la estatura, no se eligen.
  if (p?.peso_kg && p.talla_cm) {
    const porPeso = condicionPorPeso(p.peso_kg, p.talla_cm)
    todas.obesidad = porPeso === 'obesidad'
    todas.sobrepeso = porPeso === 'sobrepeso'
  }
  // fecha_inicio solo cambia cuando la condición se activa.
  await bd.query(`INSERT INTO usuario_condiciones (usuario_id, condicion_id, activa)
    SELECT $1, c.id, e.value::boolean FROM json_each_text($2::json) e JOIN condiciones_medicas c ON c.clave = e.key
    ON CONFLICT (usuario_id, condicion_id) DO UPDATE SET activa = excluded.activa,
      fecha_inicio = CASE WHEN excluded.activa AND NOT usuario_condiciones.activa THEN current_date ELSE usuario_condiciones.fecha_inicio END`,
    [usuarioId, JSON.stringify(todas)])
}

export function rutasPerfiles(app: FastifyInstance, bd: BaseDatos, permisos: Permisos) {
  const leer = async (id: string) => (await bd.query(`${PERFIL} WHERE p.id = $1`, [id])).rows[0] ?? null

  // Pública: la necesita el registro. Solo identificador y nombre.
  app.get('/api/especialistas', async () =>
    (await bd.query(`SELECT id, nombre FROM perfiles WHERE especialista AND nombre <> '' ORDER BY nombre`)).rows)

  app.get('/api/perfil', async peticion => {
    const u = await permisos.usuario(peticion)
    const { rows: [especialista] } = await bd.query(`SELECT e.nombre, e.especialidad, e.telefono, e.cedula, e.institucion, e.descripcion
      FROM perfiles p JOIN perfiles e ON e.id = p.especialista_id WHERE p.id = $1`, [u.id])
    return { perfil: await leer(u.id), especialista: especialista ?? null }
  })

  app.put<{ Body: Medidas & { condiciones: Condiciones } }>('/api/perfil', {
    schema: { body: objeto(DATOS, Object.keys(DATOS)) },
  }, async peticion => {
    const u = await permisos.usuario(peticion)
    const { condiciones, ...datos } = peticion.body
    if (!await cambiar(bd, 'perfiles', { id: u.id }, { ...datos, updated_at: new Date() })) throw noEncontrado('Tu perfil')
    await guardarCondiciones(bd, u.id, condiciones)
    return leer(u.id)
  })

  app.put<{ Body: Record<string, string | null> }>('/api/perfil/especialista', {
    schema: {
      body: objeto({
        nombre: obligatorio(100), apellido: texto(100), especialidad: texto(100), cedula: texto(50),
        telefono: texto(30), institucion: texto(150), descripcion: texto(500),
      }, ['nombre']),
    },
  }, async peticion => {
    const u = await permisos.especialista(peticion)
    return cambiar(bd, 'perfiles', { id: u.id }, { ...peticion.body, updated_at: new Date() })
  })

  app.get('/api/pacientes', async peticion => {
    const u = await permisos.especialista(peticion)
    return (await bd.query(`${PERFIL} WHERE p.especialista_id = $1 AND NOT p.especialista ORDER BY p.nombre`, [u.id])).rows
  })

  app.get<{ Params: { id: string } }>('/api/pacientes/:id', { schema: { params: idUuid } }, async peticion => {
    await permisos.deSuPaciente(peticion, peticion.params.id)
    return leer(peticion.params.id)
  })

  const nulo = (s: object) => ({ anyOf: [s, { type: 'null' }] })
  app.put<{ Params: { id: string }; Body: Medidas & { nombre: string; condiciones: Condiciones } }>('/api/pacientes/:id', {
    schema: {
      params: idUuid,
      body: objeto({
        nombre: obligatorio(100), fecha_nacimiento: nulo(DATOS.fecha_nacimiento), sexo: nulo(DATOS.sexo),
        peso_kg: nulo(DATOS.peso_kg), talla_cm: nulo(DATOS.talla_cm), actividad: DATOS.actividad, condiciones: DATOS.condiciones,
      }, ['nombre', 'condiciones']),
    },
  }, async peticion => {
    const { id } = peticion.params
    await permisos.deSuPaciente(peticion, id)
    const { condiciones, ...datos } = peticion.body
    await cambiar(bd, 'perfiles', { id }, { ...datos, updated_at: new Date() })
    await guardarCondiciones(bd, id, condiciones)
    return leer(id)
  })
}

/** Perfil inicial, con lo que la persona eligió al registrarse. */
export async function crearPerfil(bd: BaseDatos, id: string, nombre: string, registro: { especialista?: unknown; especialista_id?: unknown } = {}) {
  const especialista = registro.especialista === true
  const elegido = typeof registro.especialista_id === 'string' && !especialista ? registro.especialista_id : null
  // El especialista elegido solo se guarda si de verdad lo es.
  await bd.query(`INSERT INTO perfiles (id, nombre, especialista, especialista_id)
    VALUES ($1, $2, $3, (SELECT id FROM perfiles WHERE id::text = $4 AND especialista)) ON CONFLICT (id) DO NOTHING`,
    [id, nombre, especialista, elegido])
}
