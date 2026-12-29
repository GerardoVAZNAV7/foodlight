# FoodLight, frontend

Vue 3 con Vite.

1. Copia `.env.example` a `.env` y llena los datos de Supabase.
2. `npm install`
3. `npm run dev` y abre http://localhost:5173

Dónde está cada cosa:

- `src/assets/global.css`: colores, letra y clases compartidas, en claro y oscuro.
- `src/assets/semaforo-original.css`: estilos propios del semáforo. Conserva su aspecto original.
- `src/utils/iconos.js`: iconos de Lucide. Se usan con `<Icono n="nombre" />`; no se usan emojis.
- `src/components`: piezas compartidas. `src/views`: una por pantalla.

Por ahora los datos salen de Supabase. Se moverán a la API del backend.
