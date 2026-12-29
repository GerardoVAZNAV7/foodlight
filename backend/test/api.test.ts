import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { cargarCatalogo } from '../db/catalogo.js'
import { correoBrevo } from '../src/correo.js'
import { clasificarAlimento, type Alimento, type Regla } from '../src/semaforo.js'
import { preparar } from './base.js'

let e: Awaited<ReturnType<typeof preparar>>
let app: typeof e.app, bd: typeof e.bd, correos: typeof e.correos
beforeAll(async () => { e = await preparar(); ({ app, bd, correos } = e) }, 60_000)
afterAll(() => e?.cerrar())

const pedir = async (url: string) => (await app.inject({ url })).json()

describe('catálogo', () => {
  it('carga todo una sola vez y entrega por páginas', async () => {
    expect(await cargarCatalogo(bd)).toBe(0)
    const p1 = await pedir('/api/alimentos?limite=100')
    const p29 = await pedir('/api/alimentos?limite=100&pagina=29')
    expect([p1.total, p1.alimentos.length, p29.alimentos.length]).toEqual([2863, 100, 63])
  })

  it('busca texto literal y rechaza límites excesivos', async () => {
    expect((await pedir('/api/alimentos?buscar=CERVEZA')).total).toBeGreaterThan(0)
    expect((await pedir('/api/alimentos?buscar=%25')).alimentos.every((a: { nombre: string }) => a.nombre.includes('%'))).toBe(true)
    expect((await app.inject({ url: '/api/alimentos?limite=5000' })).statusCode).toBe(400)
  })

  it('ningún dato desconocido sale en verde, y la cerveza sale en rojo para celiaquía', async () => {
    const reglas = (await bd.query<Regla>(`SELECT c.clave AS condicion, r.campo_nutriente, r.color, r.umbral_min, r.umbral_max
      FROM reglas_semaforo r JOIN condiciones_medicas c ON c.id = r.condicion_id`)).rows
    const alimentos = (await bd.query<Alimento & { nombre: string }>('SELECT * FROM alimentos')).rows
    const color = (n: string, c: string) => clasificarAlimento(alimentos.find(a => a.nombre === n)!, [c], reglas).color
    expect(['Cerveza', 'Cerveza light', 'Trigo germinado'].map(n => color(n, 'celiaquía'))).toEqual(['rojo', 'rojo', 'rojo'])
    for (const n of ['Arroz cocido', 'Papa cocida', 'Elote crudo', 'Tortilla de maíz', 'Manzana'])
      expect(color(n, 'celiaquía'), n).toBe('verde')
    for (const n of ['Pan blanco', 'Avena cocida', 'Tortilla de maíz y trigo', 'Tortilla de harina', 'Chocolate Kit Kat', 'Cacahuate japonés', 'Harina de trigo'])
      expect(color(n, 'celiaquía'), n).toBe('rojo')
    for (const n of ['Salsa de soya', 'Nugget de pollo', 'Salsa Bechamel', 'Papas fritas', 'Consomé de pollo en cubo', 'Paté', 'Calamar frito', 'Doritos Nacho'])
      expect(color(n, 'celiaquía'), n).toBe('sin_informacion')
    expect(color('Zanahoria rallada cruda', 'diabetes_t2')).toBe('sin_informacion')
    const sinDatos = alimentos.filter(a => a.azucar_g === null && a.indice_glucemico === null)
    expect(sinDatos.length).toBeGreaterThan(600)
    expect(new Set(sinDatos.map(a => clasificarAlimento(a, ['diabetes_t2'], reglas).color))).toEqual(new Set(['sin_informacion']))
  })
})

describe('cuentas', () => {
  const publicar = (url: string, payload: object) => e.publicar(url, payload)
  const datos = { email: 'prueba@example.com', password: 'clave-de-prueba' }

  it('no deja entrar hasta confirmar el correo', async () => {
    const alta = await publicar('sign-up/email', { ...datos, name: '<b>Ana</b>' })
    expect(alta.statusCode).toBe(200)
    expect(alta.json().user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-/)
    expect((await publicar('sign-in/email', datos)).statusCode).toBe(403)

    expect(correos[0]).toMatchObject({ para: datos.email })
    expect(correos[0]!.html).not.toContain('<b>')
    const enlace = e.enlace(correos[0]!)
    expect((await app.inject({ url: enlace.pathname + enlace.search })).statusCode).toBeLessThan(400)

    const entrada = await publicar('sign-in/email', datos)
    expect(entrada.statusCode).toBe(200)
    const cookie = entrada.cookies.map(c => `${c.name}=${c.value}`).join('; ')
    const sesion = await app.inject({ url: '/api/auth/get-session', headers: { cookie } })
    expect(sesion.json().user.email).toBe(datos.email)
    expect((await publicar('sign-in/email', { ...datos, password: 'otra-clave-mala' })).statusCode).toBe(401)
  })

  it('quien viene de Supabase, sin contraseña, crea una con el enlace del correo', async () => {
    const [id, email] = ['11111111-1111-4111-8111-111111111111', 'antigua@example.com']
    await bd.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'Antigua', $2, true, now(), now())`, [id, email])
    expect((await publicar('sign-in/email', { email, password: 'clave-nueva-1' })).statusCode).toBe(401)
    await publicar('request-password-reset', { email })
    const enlace = e.enlace(correos.at(-1)!)
    expect(enlace.pathname).toBe('/restablecer')
    const token = enlace.searchParams.get('token')!
    expect((await publicar('reset-password', { token, newPassword: 'clave-nueva-1' })).statusCode).toBe(200)
    expect((await publicar('sign-in/email', { email, password: 'clave-nueva-1' })).statusCode).toBe(200)
    expect((await publicar('reset-password', { token, newPassword: 'clave-robada' })).statusCode).toBe(400)
  })

  it('manda a Brevo el formato esperado y avisa si falla', async () => {
    const red = vi.fn(async (_url: string, _opciones: RequestInit) => new Response('{}', { status: 201 }))
    const config = { apiKey: 'clave', remitente: { email: 'hola@example.com', name: 'FoodLight' } }
    const correo = { para: 'a@example.com', asunto: 'Hola', html: '<p>Hola</p>' }
    await correoBrevo(config, red as unknown as typeof fetch)(correo)
    const [url, opciones] = red.mock.calls[0]!
    expect(url).toBe('https://api.brevo.com/v3/smtp/email')
    expect(opciones.headers).toMatchObject({ 'api-key': 'clave' })
    expect(JSON.parse(opciones.body as string)).toEqual({
      sender: config.remitente, to: [{ email: 'a@example.com' }], subject: 'Hola', htmlContent: '<p>Hola</p>',
    })
    const falla = correoBrevo(config, (async () => new Response('', { status: 401 })) as typeof fetch)
    await expect(falla(correo)).rejects.toThrow('401')
  })
})
