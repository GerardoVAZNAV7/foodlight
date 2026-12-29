# FoodLight, frontend

Vue 3 con Vite.

1. Enciende el backend (`npm run dev` en su carpeta, puerto 3001).
2. `npm install`
3. `npm run dev` y abre http://localhost:5174

Dónde está cada cosa:

- `src/assets/global.css`: colores, letra y clases compartidas, en claro y oscuro.
- `src/assets/semaforo-original.css`: estilos propios del semáforo. Conserva su aspecto original.
- `src/utils/iconos.js`: iconos de Lucide. Se usan con `<Icono n="nombre" />`; no se usan emojis.
- `src/components`: piezas compartidas. `src/views`: una por pantalla.

Los datos salen de la API del backend, con `src/services/api.js`. No lleva `.env`.

Al publicar en Vercel, agrega al principio de `rewrites` en `vercel.json` la dirección del backend:
`{ "source": "/api/(.*)", "destination": "https://DIRECCION-DEL-BACKEND/api/$1" }`. En el backend, `BACKEND_URL` y `FRONTEND_URL` deben ser la dirección de la página.
