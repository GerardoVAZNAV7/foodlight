import { readdirSync, readFileSync } from 'node:fs'
import { getMigrations } from 'better-auth/db/migration'
import { crearAuth } from '../src/auth.js'
import { crearPool } from '../src/bd.js'

const url = process.env.DATABASE_URL
if (!url) throw new Error('Falta DATABASE_URL en backend/.env')
const pool = crearPool(url)
const carpeta = new URL('./migraciones/', import.meta.url)

// Primero las cuentas, porque los perfiles apuntan a ellas. Según la configuración de src/auth.ts
const auth = crearAuth({
  database: pool, bd: pool, secret: 'solo-para-crear-las-tablas-de-cuentas', backendUrl: 'http://localhost', frontendUrl: 'http://localhost',
  enviarCorreo: async () => {},
})
const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options)
await runMigrations()
console.log(`Cuentas: ${toBeCreated.length} tablas nuevas, ${toBeAdded.length} modificadas`)

const cliente = await pool.connect()
try {
  await cliente.query('CREATE TABLE IF NOT EXISTS migraciones (archivo text PRIMARY KEY, aplicada timestamptz NOT NULL DEFAULT now())')
  const hechas = new Set((await cliente.query<{ archivo: string }>('SELECT archivo FROM migraciones')).rows.map(r => r.archivo))
  for (const archivo of readdirSync(carpeta).filter(a => a.endsWith('.sql')).sort()) {
    if (hechas.has(archivo)) continue
    try {
      await cliente.query('BEGIN')
      await cliente.query(readFileSync(new URL(archivo, carpeta), 'utf8'))
      await cliente.query('INSERT INTO migraciones (archivo) VALUES ($1)', [archivo])
      await cliente.query('COMMIT')
    } catch (e) {
      await cliente.query('ROLLBACK')
      throw e
    }
    console.log('Aplicada:', archivo)
  }
} finally {
  cliente.release()
}

await pool.end()
