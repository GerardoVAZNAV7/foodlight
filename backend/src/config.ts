function requerida(nombre: string): string {
  const valor = process.env[nombre]?.trim()
  if (!valor) throw new Error(`Falta la variable ${nombre}. Revisa backend/.env.example`)
  return valor
}

export function leerConfig() {
  return {
    databaseUrl: requerida('DATABASE_URL'),
    authSecret: requerida('BETTER_AUTH_SECRET'),
    backendUrl: requerida('BACKEND_URL'),
    frontendUrl: requerida('FRONTEND_URL'),
    puerto: Number(process.env.PORT ?? 3001),
    brevo: {
      apiKey: requerida('BREVO_API_KEY'),
      remitente: {
        email: requerida('BREVO_REMITENTE_EMAIL'),
        name: process.env.BREVO_REMITENTE_NOMBRE?.trim() || 'FoodLight',
      },
    },
  }
}
