import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { getMigrations } from 'better-auth/db/migration'
import { cargarCatalogo } from '../db/catalogo.js'
import { crearApp } from '../src/app.js'
import { crearAuth } from '../src/auth.js'
import type { Correo } from '../src/correo.js'

export const urls = { backendUrl: 'http://localhost:3000', frontendUrl: 'http://localhost:5173' }

/** API completa sobre un PostgreSQL en memoria, con las mismas migraciones que Neon. */
export async function preparar() {
  const pglite = new PGlite({ parsers: { 1700: Number, 1082: (v: string) => v } })
  const bd = { query: <T>(sql: string, valores?: unknown[]) => pglite.query<T>(sql, valores) }
  // Better Auth espera un pool de pg: esto es lo único que usa de él.
  const pool = { connect: async () => ({ query: async (sql: string, v: unknown[]) => {
    const r = await pglite.query(sql, v)
    return { ...r, command: sql.trim().split(/\s/)[0]!.toUpperCase(), rowCount: r.affectedRows ?? r.rows.length }
  }, release() {} }), end: async () => {} }
  const correos: Correo[] = []
  const auth = crearAuth({
    database: pool as never, bd, secret: 'secreto-solo-para-pruebas-automaticas-123', ...urls,
    enviarCorreo: async c => { correos.push(c) },
  })
  await (await getMigrations(auth.options)).runMigrations()
  const carpeta = new URL('../db/migraciones/', import.meta.url)
  for (const a of readdirSync(carpeta).sort()) await pglite.exec(readFileSync(new URL(a, carpeta), 'utf8'))
  await cargarCatalogo(bd)
  const app = await crearApp({ bd, auth, ...urls })

  const enlace = (c: Correo) => new URL(c.html.match(/href="([^"]+)"/)![1]!.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)))
  const publicar = (url: string, payload: object) =>
    app.inject({ method: 'POST', url: `/api/auth/${url}`, payload, headers: { origin: urls.frontendUrl } })

  /** Registra, confirma el correo, entra y devuelve una función para hacer peticiones como esa persona. */
  async function persona(nombre: string, extra: object = {}) {
    const datos = { email: `${nombre.toLowerCase()}@example.com`, password: 'clave-de-prueba' }
    const id = (await publicar('sign-up/email', { ...datos, name: nombre, ...extra })).json().user.id as string
    const e = enlace(correos.at(-1)!)
    await app.inject({ url: e.pathname + e.search })
    const cookie = (await publicar('sign-in/email', datos)).cookies.map(c => `${c.name}=${c.value}`).join('; ')
    const pedir = async (method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: object) => {
      const r = await app.inject({ method, url: `/api/${url}`, headers: { cookie }, ...(payload ? { payload } : {}) })
      return { estado: r.statusCode, datos: r.body ? r.json() : null }
    }
    return { id, cookie, pedir }
  }
  return { app, bd, pglite, correos, enlace, publicar, persona, cerrar: async () => { await app.close(); await pglite.close() } }
}
