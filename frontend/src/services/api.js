// Todas las peticiones van a /api en la misma dirección de la página: Vite (o Vercel) las pasa al backend.
// La sesión viaja en una cookie que el código de la página no puede leer.
const MENSAJES = {
  INVALID_EMAIL_OR_PASSWORD: 'Correo o contraseña incorrectos.',
  EMAIL_NOT_VERIFIED: 'Confirma tu correo antes de entrar. Te acabamos de enviar un enlace nuevo.',
  INVALID_EMAIL: 'Correo no válido.',
  PASSWORD_TOO_SHORT: 'La contraseña debe tener al menos 8 caracteres.',
  PASSWORD_TOO_LONG: 'La contraseña es demasiado larga: usa hasta 72 caracteres.',
  INVALID_TOKEN: 'El enlace ya se usó o venció. Pide uno nuevo.',
}

async function pedir(method, ruta, datos) {
  let r
  try {
    r = await fetch(`/api/${ruta}`, {
      method,
      ...(datos !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) }),
    })
  } catch {
    throw new Error('No hay conexión con FoodLight. Revisa tu internet e inténtalo de nuevo.')
  }
  const cuerpo = r.status === 204 ? null : await r.json().catch(() => null)
  if (r.ok) return cuerpo
  if (r.status === 401 && !ruta.startsWith('auth/')) window.location.assign('/login')   // la sesión venció
  if (r.status === 429) throw new Error('Demasiados intentos. Espera un momento.')
  throw new Error(MENSAJES[cuerpo?.code] || cuerpo?.error || 'No se pudo completar. Inténtalo de nuevo.')
}

export const api = {
  get: ruta => pedir('GET', ruta),
  post: (ruta, datos = {}) => pedir('POST', ruta, datos),
  put: (ruta, datos) => pedir('PUT', ruta, datos),
  patch: (ruta, datos) => pedir('PATCH', ruta, datos),
  del: ruta => pedir('DELETE', ruta),
}
