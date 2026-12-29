# 🚦 FoodLight

App de guía nutricional personalizada con semáforo de alimentos.

---

## 📂 Carpetas

- `frontend/`: la app en Vue 3. **Todavía usa Supabase**; se conectará al backend módulo por módulo.
- `backend/`: API en Node con TypeScript, para PostgreSQL en Neon.
- `sql-migrations/`: cambios hechos en la base anterior de Supabase.

## 🚀 Frontend

Copia `frontend/.env.example` como `frontend/.env` y llénalo (si ya tenías un `.env` en la raíz, muévelo ahí).

```bash
cd frontend
npm install
npm run dev
```

Abre http://localhost:5173

En Vercel, la opción **Root Directory** debe ser `frontend`.

## 🔌 Backend

Copia `backend/.env.example` como `backend/.env` y llénalo con los datos de Neon y Brevo.

```bash
cd backend
npm install
npm test             # no necesita Neon ni Brevo
npm run db:migrar    # crea las tablas
npm run db:cargar    # carga los alimentos, solo si no hay
npm run dev          # http://localhost:3000/api/salud
```

| Archivo | Qué hace |
|---|---|
| `src/semaforo.ts` | Color de alimentos y recetas según las reglas guardadas |
| `src/nutricion.ts` | Calorías, peso y nutrientes por porción |
| `src/alimentos.ts` | Catálogo con búsqueda y páginas |
| `src/auth.ts`, `src/correo.ts` | Cuentas, sesión y confirmación de correo con Brevo |
| `db/catalogo.ts` | Carga de alimentos y correcciones pendientes de validar |

---

## ✅ Heurísticas de Nielsen implementadas

| # | Heurística | Dónde se aplica |
|---|------------|-----------------|
| 1 | **Visibilidad del estado del sistema** | StatusToast en cada acción (loading, error, éxito). Barra de progreso al cargar CSV. |
| 2 | **Coincidencia con el mundo real** | Lenguaje médico claro ("celiaquía", "hipertensión"), iconos reconocibles |
| 3 | **Control y libertad del usuario** | Botones "← Volver", registro en 2 pasos, edición de perfil siempre disponible |
| 5 | **Prevención de errores** | Validación en tiempo real de formularios, indicador "cambios sin guardar" |
| 6 | **Reconocimiento antes que recuerdo** | Íconos + etiquetas en toda la UI, chips de padecimientos visibles |

---

## 🗃️ Lógica del semáforo

| Condición | Rojo | Amarillo | Verde |
|-----------|------|----------|-------|
| Celiaquía | `contiene_gluten = TRUE` | — | Sin gluten |
| Hipertensión | `sodio_mg > 400` | `sodio_mg 150–400` | `sodio_mg < 150` |
| Diabetes | `IG > 70` o `azúcar > 15g` | `IG 55–70` o `azúcar 8–15g` | `IG < 55` |

Si falta el dato que una regla necesita, el backend responde `sin_informacion` en lugar de verde.
Estos límites y las correcciones de gluten debe validarlos un nutriólogo.
