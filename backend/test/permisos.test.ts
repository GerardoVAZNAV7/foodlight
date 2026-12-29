import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { importar, type Respaldo } from '../db/importar.js'
import { preparar } from './base.js'

let e: Awaited<ReturnType<typeof preparar>>
type Persona = Awaited<ReturnType<typeof e.persona>>
let ana: Persona, beto: Persona, laura: Persona, jorge: Persona   // dos especialistas y un paciente de cada quien

const entrada = { fecha: '2026-12-01', tipo_comida: 'comida', origen: 'alimento', alimento_nombre: 'Arroz cocido', alimento_kcal: 120, color_semaforo: 'verde' }
const receta = (n: object[] = [{ alimento_id: 1, cantidad: 2, unidad: 'g', notas: null }]) =>
  ({ nombre: 'Sopa', tipo_comida: 'comida', porciones: 2, ingredientes: n })
const rango = 'desde=2026-11-01&hasta=2026-12-31'

beforeAll(async () => {
  e = await preparar()
  ana = await e.persona('Ana', { especialista: true })
  beto = await e.persona('Beto', { especialista: true })
  laura = await e.persona('Laura', { especialista_id: ana.id })
  jorge = await e.persona('Jorge', { especialista_id: beto.id })
}, 60_000)
afterAll(() => e?.cerrar())

describe('permisos', () => {
  it('sin sesión no se ve ni se cambia nada personal', async () => {
    const abiertas = new Set(['GET /api/alimentos', 'GET /api/alimentos/todos', 'GET /api/grupos-alimentos', 'GET /api/especialistas'])
    const casos: [string, string, object?][] = [
      ['GET', 'perfil'], ['GET', 'pacientes'], ['GET', `pacientes/${laura.id}`], ['GET', `diario?${rango}`], ['GET', `pacientes/diario?${rango}`],
      ['GET', `pacientes/${laura.id}/diario?${rango}`], ['GET', `pacientes/${laura.id}/dietas`], ['GET', 'dietas'], ['GET', 'recetas'], ['GET', 'recetas/1'],
      ['GET', 'favoritos'], ['GET', 'condiciones'], ['GET', 'reglas'], ['POST', 'diario', entrada], ['POST', 'recetas', receta()], ['DELETE', 'alimentos/1'],
      ['DELETE', 'diario/1'], ['DELETE', 'dietas/1'], ['DELETE', 'recetas/1'], ['DELETE', 'reglas/1'], ['DELETE', 'condiciones/1'], ['PUT', 'favoritos/1'],
      ['POST', 'alimentos', { nombre: 'x', grupo_id: 1 }], ['POST', 'dietas', { nombre: 'x' }], ['PATCH', 'dietas/1', { activa: false }],
    ]
    for (const [method, url, payload] of casos)
      expect((await e.app.inject({ method: method as 'GET', url: `/api/${url}`, ...(payload ? { payload } : {}) })).statusCode, `${method} ${url}`).toBe(401)
    for (const a of abiertas) expect((await e.app.inject({ url: a.slice(4) })).statusCode, a).toBe(200)
    expect(Object.keys((await e.app.inject({ url: '/api/especialistas' })).json()[0])).toEqual(['id', 'nombre'])
  })

  it('un paciente no entra a las secciones del especialista', async () => {
    const casos: Parameters<Persona['pedir']>[] = [
      ['GET', 'pacientes'], ['GET', `pacientes/${jorge.id}`], ['GET', `pacientes/${laura.id}/diario?${rango}`], ['GET', `pacientes/diario?${rango}`],
      ['POST', 'alimentos', { nombre: 'x', grupo_id: 1 }], ['PUT', 'alimentos/1', { nombre: 'x', grupo_id: 1 }], ['DELETE', 'alimentos/1'],
      ['POST', 'recetas', receta()], ['DELETE', 'recetas/1'], ['POST', 'dietas', { nombre: 'x' }], ['PATCH', 'dietas/1', { activa: false }],
      ['POST', 'condiciones', { nombre: 'Gota', clave: 'gota' }], ['DELETE', 'reglas/1'], ['PUT', 'perfil/especialista', { nombre: 'Laura' }],
    ]
    for (const c of casos) expect((await laura.pedir(...c)).estado, `${c[0]} ${c[1]}`).toBe(403)
  })

  it('cada especialista ve solo a sus pacientes', async () => {
    expect((await ana.pedir('GET', 'pacientes')).datos.map((p: { nombre: string }) => p.nombre)).toEqual(['Laura'])
    expect((await ana.pedir('GET', `pacientes/${laura.id}`)).estado).toBe(200)
    await jorge.pedir('POST', 'diario', entrada)
    expect((await ana.pedir('GET', `pacientes/diario?${rango}`)).datos).toEqual([])
    expect((await beto.pedir('GET', `pacientes/diario?${rango}`)).datos).toHaveLength(1)
    const ficha = { nombre: 'Otro', condiciones: {} }
    const casos: Parameters<Persona['pedir']>[] = [['GET', `pacientes/${jorge.id}`], ['PUT', `pacientes/${jorge.id}`, ficha],
      ['GET', `pacientes/${jorge.id}/diario?${rango}`], ['GET', `pacientes/${jorge.id}/dietas`], ['POST', 'dietas', { nombre: 'x', paciente_id: jorge.id }],
      ['GET', `pacientes/${beto.id}`]]
    for (const c of casos) expect((await ana.pedir(...c)).estado, `${c[0]} ${c[1]}`).toBe(404)
  })

  it('el diario es de cada persona', async () => {
    const mia = (await laura.pedir('POST', 'diario', entrada)).datos
    expect(mia).toMatchObject({ user_id: laura.id, fecha: '2026-12-01', alimento_kcal: 120 })
    expect((await laura.pedir('POST', 'diario', { ...entrada, user_id: jorge.id })).estado).toBe(400)
    expect((await jorge.pedir('DELETE', `diario/${mia.id}`)).estado).toBe(404)
    expect((await laura.pedir('GET', `diario?${rango}`)).datos).toHaveLength(1)
    expect((await laura.pedir('GET', 'diario?desde=2026-12-31&hasta=2026-12-01')).estado).toBe(400)
    expect((await laura.pedir('DELETE', `diario/${mia.id}`)).estado).toBe(204)
  })

  it('cada especialista maneja solo las dietas que creó, y el paciente ve la suya', async () => {
    const d = (await ana.pedir('POST', 'dietas', { nombre: 'Baja en sodio', paciente_id: laura.id, kcal_objetivo: 1800 })).datos
    expect((await beto.pedir('PATCH', `dietas/${d.id}`, { activa: false })).estado).toBe(404)
    expect((await beto.pedir('DELETE', `dietas/${d.id}`)).estado).toBe(404)
    expect((await ana.pedir('PATCH', `dietas/${d.id}`, { paciente_id: jorge.id })).estado).toBe(404)
    expect((await laura.pedir('GET', 'dietas')).datos).toHaveLength(1)
    expect((await laura.pedir('GET', 'perfil')).datos.perfil.dieta.kcal_objetivo).toBe(1800)
    await ana.pedir('PATCH', `dietas/${d.id}`, { activa: false })
    expect((await laura.pedir('GET', 'perfil')).datos.perfil.dieta).toBeNull()
  })

  it('nadie se cambia el rol ni se asigna a otro especialista desde su perfil', async () => {
    const datos = { fecha_nacimiento: '1990-05-10', sexo: 'F', peso_kg: 90, talla_cm: 160, actividad: 1.375, condiciones: { hipertension: true, sobrepeso: true } }
    expect((await laura.pedir('PUT', 'perfil', { ...datos, especialista: true })).estado).toBe(400)
    const { datos: p } = await laura.pedir('PUT', 'perfil', datos)
    expect(p).toMatchObject({ fecha_nacimiento: '1990-05-10', especialista: false, especialista_id: ana.id, condiciones: { hipertension: true, obesidad: true } })
    expect(p.condiciones.sobrepeso).toBeUndefined()
    const falso = await e.persona('Falso', { especialista_id: laura.id })
    expect((await falso.pedir('GET', 'perfil')).datos.perfil.especialista_id).toBeNull()
  })
})

describe('catálogos', () => {
  it('la receta se guarda completa o no se guarda, y las pausadas no llegan al paciente', async () => {
    expect((await ana.pedir('POST', 'recetas', receta([{ alimento_id: 999999, cantidad: 1, unidad: 'g' }]))).estado).toBe(409)
    expect((await ana.pedir('GET', 'recetas')).datos).toHaveLength(0)
    const { id } = (await ana.pedir('POST', 'recetas', receta())).datos
    await ana.pedir('PUT', `recetas/${id}`, receta([{ alimento_id: 2, cantidad: 1, unidad: 'pieza' }, { alimento_id: 3, cantidad: 5, unidad: 'g' }]))
    const { datos } = await laura.pedir('GET', `recetas/${id}`)
    expect(datos.ingredientes.map((i: { alimento_id: number }) => i.alimento_id)).toEqual([2, 3])
    expect(datos.ingredientes[0].alimento.nombre).toBeTruthy()
    await laura.pedir('PUT', `favoritos/${id}`)
    expect((await laura.pedir('GET', 'favoritos')).datos).toEqual([id])
    await ana.pedir('PATCH', `recetas/${id}`, { activa: false })
    expect((await laura.pedir('GET', `recetas/${id}`)).estado).toBe(404)
    expect((await laura.pedir('GET', 'recetas')).datos).toEqual([])
    expect((await ana.pedir('DELETE', 'alimentos/2')).estado).toBe(409)
    expect((await ana.pedir('DELETE', `recetas/${id}`)).estado).toBe(204)
  })

  it('un cambio de alimento se ve de inmediato en el catálogo completo', async () => {
    const ver = async (id: number) => (await laura.pedir('GET', 'alimentos/todos')).datos.find((a: { id: number }) => a.id === id)
    expect(await ver(999999)).toBeUndefined()
    const { id } = (await ana.pedir('POST', 'alimentos', { nombre: 'Nuevo', grupo_id: 1, contiene_gluten: null })).datos
    expect(await ver(id)).toMatchObject({ nombre: 'Nuevo', contiene_gluten: null })
    await ana.pedir('PUT', `alimentos/${id}`, { nombre: 'Nuevo', grupo_id: 1, contiene_gluten: true })
    expect((await ver(id)).contiene_gluten).toBe(true)
    await ana.pedir('DELETE', `alimentos/${id}`)
    expect(await ver(id)).toBeUndefined()
  })

  it('no se pueden quitar los padecimientos que usa el semáforo', async () => {
    const cs = (await ana.pedir('GET', 'condiciones')).datos as { id: number; clave: string }[]
    const celiaca = cs.find(c => c.clave === 'celiaquía')!
    expect((await ana.pedir('DELETE', `condiciones/${celiaca.id}`)).estado).toBe(409)
    expect((await ana.pedir('PUT', `condiciones/${celiaca.id}`, { nombre: 'Celiaquía', clave: 'otra' })).estado).toBe(409)
    expect((await ana.pedir('PUT', `condiciones/${celiaca.id}`, { nombre: 'Enfermedad celíaca', clave: 'celiaquía' })).estado).toBe(200)
    const nueva = (await ana.pedir('POST', 'condiciones', { nombre: 'Gota', clave: 'gota' })).datos
    expect((await ana.pedir('POST', 'condiciones', { nombre: 'Gota', clave: 'gota' })).estado).toBe(409)
    expect((await ana.pedir('DELETE', `condiciones/${nueva.id}`)).estado).toBe(204)
  })
})

it('el respaldo se copia una sola vez y deja fuera los registros sin cuenta', async () => {
  const [esp, pac, nadie] = ['a', 'b', 'c'].map(l => l.repeat(8) + '-1111-4111-8111-111111111111') as [string, string, string]
  const hoy = '2026-03-01T10:00:00+00:00'
  const d = { fecha: '2026-03-01', tipo_comida: 'cena', origen: 'receta', receta_id: 700, receta_nombre: 'Avena', created_at: hoy }
  const respaldo: Respaldo = {
    usuarios: [esp, pac].map((id, i) => ({ id, email: `Viejo${i}@example.com`, created_at: hoy, email_confirmed_at: hoy, nombre: null })),
    profiles: [{ id: pac, nombre: 'Paz', especialista: false, especialista_id: esp, actividad: 1.2 }, { id: esp, nombre: 'Eva', especialista: true, especialista_id: null, actividad: 1.2 }],
    condiciones_medicas: [{ id: 3, clave: 'celiaquía' }, { id: 4, clave: 'ninguna' }],
    usuario_condiciones: [3, 4].map(condicion_id => ({ usuario_id: pac, condicion_id, activa: true, fecha_inicio: '2026-01-01' })),
    recetas: [{ id: 700, nombre: 'Avena', tipo_comida: 'desayuno', porciones: 1, activa: true, created_at: hoy, updated_at: hoy }],
    receta_ingredientes: [{ id: 900, receta_id: 700, alimento_id: 1366, cantidad: 150, unidad: 'g', notas: 'Avena en hojuelas', created_at: hoy }],
    favoritos_recetas: [{ usuario_id: pac, receta_id: 700, created_at: hoy }],
    dietas: [{ id: 50, especialista_id: esp, paciente_id: pac, nombre: 'D', activa: true, created_at: hoy, updated_at: hoy }],
    diario_alimenticio: [{ id: 60, user_id: pac, ...d }, { id: 61, user_id: nadie, ...d }],
  }
  expect(await importar(e.bd, respaldo)).toEqual({ user: 2, perfiles: 2, usuario_condiciones: 1, recetas: 1, receta_ingredientes: 1, favoritos_recetas: 1, dietas: 1, diario_alimenticio: 1 })
  expect(new Set(Object.values(await importar(e.bd, respaldo)))).toEqual(new Set([0]))
  const { rows } = await e.bd.query<{ nombre: string }>('SELECT a.nombre FROM receta_ingredientes i JOIN alimentos a ON a.id = i.alimento_id WHERE i.id = 900')
  expect(rows[0]!.nombre).toBe('Avena en hojuelas')
  expect((await ana.pedir('POST', 'recetas', receta())).datos.id).toBe(701)
})
