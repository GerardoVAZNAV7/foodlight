import { crearApp } from './app.js'
import { crearAuth } from './auth.js'
import { crearPool } from './bd.js'
import { leerConfig } from './config.js'
import { correoBrevo } from './correo.js'

const config = leerConfig()
const pool = crearPool(config.databaseUrl)
const auth = crearAuth({
  database: pool,
  bd: pool,
  secret: config.authSecret,
  backendUrl: config.backendUrl,
  frontendUrl: config.frontendUrl,
  enviarCorreo: correoBrevo(config.brevo),
})
const app = await crearApp({ bd: pool, auth, ...config, logger: true })
await app.listen({ port: config.puerto, host: '0.0.0.0' })
