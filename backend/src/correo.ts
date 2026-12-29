export interface Correo { para: string; nombre?: string; asunto: string; html: string }
export type EnviarCorreo = (correo: Correo) => Promise<void>

interface ConfigBrevo { apiKey: string; remitente: { email: string; name: string } }

export function correoBrevo(config: ConfigBrevo, pedir: typeof fetch = fetch): EnviarCorreo {
  return async ({ para, nombre, asunto, html }) => {
    const respuesta = await pedir('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': config.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: config.remitente,
        to: [{ email: para, ...(nombre ? { name: nombre } : {}) }],
        subject: asunto,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    // Sin el cuerpo de la respuesta: podría traer el correo del usuario a los registros.
    if (!respuesta.ok) throw new Error(`Brevo respondió ${respuesta.status}`)
  }
}

const escapar = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

export function correoConfirmacion(usuario: { email: string; name: string }, enlace: string): Correo {
  return {
    para: usuario.email,
    nombre: usuario.name.slice(0, 70),
    asunto: 'Confirma tu correo en FoodLight',
    html: `<p>Hola, ${escapar(usuario.name)}:</p>
<p>Confirma tu correo para entrar a FoodLight.</p>
<p><a href="${escapar(enlace)}">Confirmar mi correo</a></p>
<p>Si no creaste esta cuenta, ignora este mensaje.</p>`,
  }
}

export function correoContrasena(usuario: { email: string; name: string }, enlace: string): Correo {
  return {
    para: usuario.email,
    nombre: usuario.name.slice(0, 70),
    asunto: 'Crea tu nueva contraseña de FoodLight',
    html: `<p>Hola, ${escapar(usuario.name)}:</p>
<p>Abre este enlace para crear una nueva contraseña. Funciona durante una hora.</p>
<p><a href="${escapar(enlace)}">Crear mi contraseña</a></p>
<p>Si no la pediste, ignora este mensaje: tu cuenta sigue igual.</p>`,
  }
}
