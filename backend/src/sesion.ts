import type { FastifyRequest } from 'fastify'
import { fromNodeHeaders } from 'better-auth/node'
import type { Auth } from './auth.js'
import type { BaseDatos } from './bd.js'

export interface Usuario { id: string; especialista: boolean }

/** Error con un mensaje que se puede mostrar a la persona. */
export class ErrorApi extends Error {
  constructor(public statusCode: number, mensaje: string) { super(mensaje) }
}
export const noEncontrado = (que = 'Eso') => new ErrorApi(404, `${que} no existe o no tienes acceso.`)

export type Permisos = ReturnType<typeof crearPermisos>

export function crearPermisos(auth: Auth, bd: BaseDatos) {
  /** Quién hace la petición. El rol se lee de la base, nunca de lo que mande el navegador. */
  async function usuario(peticion: FastifyRequest): Promise<Usuario> {
    const sesion = await auth.api.getSession({ headers: fromNodeHeaders(peticion.headers) })
    if (!sesion) throw new ErrorApi(401, 'Inicia sesión para continuar.')
    const { rows } = await bd.query<{ especialista: boolean }>('SELECT especialista FROM perfiles WHERE id = $1', [sesion.user.id])
    return { id: sesion.user.id, especialista: rows[0]?.especialista ?? false }
  }
  async function especialista(peticion: FastifyRequest): Promise<Usuario> {
    const u = await usuario(peticion)
    if (!u.especialista) throw new ErrorApi(403, 'Esta sección es solo para especialistas.')
    return u
  }
  /** Especialista que además tiene a su cargo a ese paciente. */
  async function deSuPaciente(peticion: FastifyRequest, pacienteId: string): Promise<Usuario> {
    const u = await especialista(peticion)
    const { rows } = await bd.query('SELECT 1 FROM perfiles WHERE id = $1 AND especialista_id = $2 AND NOT especialista', [pacienteId, u.id])
    if (!rows.length) throw noEncontrado('Ese paciente')
    return u
  }
  return { usuario, especialista, deSuPaciente }
}
