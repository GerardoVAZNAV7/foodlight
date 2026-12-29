import Fastify from 'fastify'
import compress from '@fastify/compress'
import cors from '@fastify/cors'
import { fromNodeHeaders } from 'better-auth/node'
import type { BaseDatos } from './bd.js'
import type { Auth } from './auth.js'
import { rutasAlimentos } from './alimentos.js'
import { rutasDiario } from './diario.js'
import { rutasDietas } from './dietas.js'
import { rutasPadecimientos } from './padecimientos.js'
import { rutasPerfiles } from './perfiles.js'
import { rutasRecetas } from './recetas.js'
import { crearPermisos, ErrorApi } from './sesion.js'

interface Dependencias { bd: BaseDatos; auth: Auth; backendUrl: string; frontendUrl: string; logger?: boolean }

// Lo que PostgreSQL rechaza y sí se le puede explicar a la persona.
const RECHAZOS: Record<string, [number, string]> = {
  23505: [409, 'Ya existe un registro con esos datos.'],
  23503: [409, 'No se puede: hay otros datos que dependen de este registro, o el elegido ya no existe.'],
  23514: [400, 'Algún valor no es válido.'],
}

export async function crearApp({ bd, auth, backendUrl, frontendUrl, logger = false }: Dependencias) {
  const app = Fastify({
    // Un campo desconocido se rechaza, en vez de quitarlo en silencio.
    ajv: { customOptions: { removeAdditional: false } },
    // La dirección se registra sin parámetros: el enlace de confirmación lleva un token.
    logger: logger && {
      serializers: { req: (r: { method: string; url: string }) => ({ method: r.method, url: r.url.split('?')[0] }) },
    },
  })
  await app.register(cors, { origin: frontendUrl, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] })
  await app.register(compress, { encodings: ['br', 'gzip'] })

  app.setErrorHandler((error: Error & { code?: string; statusCode?: number; validation?: unknown }, peticion, respuesta) => {
    const [estado, mensaje] = error instanceof ErrorApi ? [error.statusCode, error.message]
      : error.validation ? [400, 'Revisa los datos: falta alguno o tiene un valor no válido.']
      : RECHAZOS[error.code ?? ''] ?? (error.statusCode && error.statusCode < 500 ? [error.statusCode, 'No se pudo procesar la petición.'] : [500, 'Algo falló de nuestro lado. Inténtalo de nuevo.'])
    // Sin el detalle de PostgreSQL, que puede traer datos de salud.
    if (estado === 500) peticion.log.error({ codigo: error.code, mensaje: error.message }, 'Error no esperado')
    respuesta.status(estado).send({ error: mensaje })
  })

  app.get('/api/salud', async () => ({ ok: true }))
  const permisos = crearPermisos(auth, bd)
  rutasAlimentos(app, bd, permisos)
  rutasPadecimientos(app, bd, permisos)
  rutasPerfiles(app, bd, permisos)
  rutasRecetas(app, bd, permisos)
  rutasDietas(app, bd, permisos)
  rutasDiario(app, bd, permisos)

  app.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    async handler(peticion, respuesta) {
      const r = await auth.handler(new Request(new URL(peticion.url, backendUrl), {
        method: peticion.method,
        headers: fromNodeHeaders(peticion.headers),
        ...(peticion.body ? { body: JSON.stringify(peticion.body) } : {}),
      }))
      respuesta.status(r.status)
      r.headers.forEach((valor, clave) => {
        if (clave !== 'set-cookie') respuesta.header(clave, valor)
      })
      const cookies = r.headers.getSetCookie()
      if (cookies.length) respuesta.header('set-cookie', cookies)
      return respuesta.send(r.body ? await r.text() : null)
    },
  })
  return app
}
