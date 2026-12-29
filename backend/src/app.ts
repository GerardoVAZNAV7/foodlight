import Fastify from 'fastify'
import cors from '@fastify/cors'
import { fromNodeHeaders } from 'better-auth/node'
import type { BaseDatos } from './bd.js'
import type { Auth } from './auth.js'
import { rutasAlimentos } from './alimentos.js'

interface Dependencias { bd: BaseDatos; auth: Auth; backendUrl: string; frontendUrl: string; logger?: boolean }

export async function crearApp({ bd, auth, backendUrl, frontendUrl, logger = false }: Dependencias) {
  const app = Fastify({
    // La dirección se registra sin parámetros: el enlace de confirmación lleva un token.
    logger: logger && {
      serializers: { req: (r: { method: string; url: string }) => ({ method: r.method, url: r.url.split('?')[0] }) },
    },
  })
  await app.register(cors, { origin: frontendUrl, credentials: true })

  app.get('/api/salud', async () => ({ ok: true }))
  rutasAlimentos(app, bd)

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
