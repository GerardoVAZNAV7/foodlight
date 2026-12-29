import { betterAuth, type BetterAuthOptions } from 'better-auth'
import bcrypt from 'bcryptjs'
import { correoConfirmacion, type EnviarCorreo } from './correo.js'

interface ConfigAuth {
  database: BetterAuthOptions['database']
  secret: string
  backendUrl: string
  frontendUrl: string
  enviarCorreo: EnviarCorreo
}

export function crearAuth({ database, secret, backendUrl, frontendUrl, enviarCorreo }: ConfigAuth) {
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
      // Supabase guarda bcrypt; así los usuarios podrán conservar su contraseña.
      password: {
        hash: contrasena => bcrypt.hash(contrasena, 10),
        verify: ({ hash, password }) => bcrypt.compare(password, hash),
      },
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
