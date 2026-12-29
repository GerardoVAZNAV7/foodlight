# FoodLight, backend

API con Node 22, TypeScript, Fastify y PostgreSQL en Neon.

1. Copia `.env.example` a `.env` y llena los datos. El `.env` no se sube a GitHub.
2. `npm install`
3. `npm run dev`

Para una base nueva: `npm run db:migrar` crea las tablas y `npm run db:cargar` llena el catálogo de alimentos.

Quién puede qué se decide en `src/sesion.ts`: cada paciente ve lo suyo y cada especialista a sus pacientes. Los catálogos solo los cambia un especialista.

Pruebas: `npm test`. No necesitan la base de Neon.

El remitente de `BREVO_REMITENTE_EMAIL` debe estar verificado en Brevo; si no, los correos de confirmación no salen.
