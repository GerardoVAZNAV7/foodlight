# FoodLight, backend

API con Node 22, TypeScript, Fastify y PostgreSQL en Neon.

1. Copia `.env.example` a `.env` y llena los datos. El `.env` no se sube a GitHub.
2. `npm install`
3. `npm run dev`

Pruebas: `npm test`. No necesitan la base de Neon.

El remitente de `BREVO_REMITENTE_EMAIL` debe estar verificado en Brevo; si no, los correos de confirmación no salen.
