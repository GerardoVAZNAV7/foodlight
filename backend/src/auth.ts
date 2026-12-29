import { betterAuth, type BetterAuthOptions } from 'better-auth'
import bcrypt from 'bcryptjs'
import type { BaseDatos } from './bd.js'
import { correoConfirmacion, correoContrasena, type EnviarCorreo } from './correo.js'
import { crearPerfil } from './perfiles.js'

interface ConfigAuth {
  database: BetterAuthOptions['database']
  bd: BaseDatos
  secret: string
  backendUrl: string
  frontendUrl: string
  enviarCorreo: EnviarCorreo
}

export function crearAuth({ database, bd, secret, backendUrl, frontendUrl, enviarCorreo }: ConfigAuth) {
  return betterAuth({
    database,
    secret,
    baseURL: backendUrl,
    trustedOrigins: [frontendUrl],
    // UUID, como en Supabase: perfiles, diario y dietas apuntan a ese identificador.
    advanced: { database: { generateId: 'uuid' } },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      // bcrypt solo considera 72 bytes.
      maxPasswordLength: 72,
      password: {
        hash: contrasena => bcrypt.hash(contrasena, 10),
        verify: ({ hash, password }) => bcrypt.compare(password, hash),
      },
      // También sirve para quien viene de Supabase y todavía no tiene contraseña aquí.
      sendResetPassword: async ({ user, token }) => {
        enviarCorreo(correoContrasena(user, `${frontendUrl}/restablecer?token=${encodeURIComponent(token)}`))
          .catch((e: Error) => console.error('No se pudo enviar el cambio de contraseña:', e.message))
      },
      revokeSessionsOnPasswordReset: true,
    },
    databaseHooks: {
      user: { create: { after: async (user, ctx) => crearPerfil(bd, user.id, user.name, ctx?.body) } },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      // No se espera el envío para no revelar por el tiempo si una cuenta existe.
      sendVerificationEmail: async ({ user, url }) => {
        enviarCorreo(correoConfirmacion(user, url))
          .catch((e: Error) => console.error('No se pudo enviar la confirmación:', e.message))
      },
    },
  })
}
export type Auth = ReturnType<typeof crearAuth>
