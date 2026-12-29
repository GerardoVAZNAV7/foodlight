import { describe, expect, it } from 'vitest'
import { clasificarAlimento, clasificarReceta, type Regla } from '../src/semaforo.js'
import { caloriasDiarias, condicionPorPeso, nutrienteEnGramos, porcentajeDeMeta } from '../src/nutricion.js'

const r = (condicion: string, campo_nutriente: Regla['campo_nutriente'], color: Regla['color'],
  umbral_min: number | null = null, umbral_max: number | null = null): Regla =>
  ({ condicion, campo_nutriente, color, umbral_min, umbral_max })
const reglas = [
  r('celiaquía', 'contiene_gluten', 'rojo'),
  r('hipertension', 'sodio_mg', 'rojo', 400), r('hipertension', 'sodio_mg', 'amarillo', 150, 400),
  r('diabetes_t2', 'azucar_g', 'rojo', 15), r('diabetes_t2', 'azucar_g', 'amarillo', 8, 15),
  r('diabetes_t2', 'indice_glucemico', 'rojo', 70), r('diabetes_t2', 'indice_glucemico', 'amarillo', 55, 70),
]
const color = (a: Parameters<typeof clasificarAlimento>[0], ...c: string[]) => clasificarAlimento(a, c, reglas).color

describe('semáforo', () => {
  it.each([[150, 'verde'], [151, 'amarillo'], [400, 'amarillo'], [401, 'rojo'], [0, 'verde'], [null, 'sin_informacion']])(
    'hipertensión con %s mg de sodio: %s', (sodio_mg, esperado) =>
      expect(color({ sodio_mg }, 'hipertension')).toBe(esperado))

  it.each([[true, 'rojo'], [false, 'verde'], [null, 'sin_informacion'], [undefined, 'sin_informacion']])(
    'celiaquía con gluten %s: %s', (contiene_gluten, esperado) =>
      expect(color({ contiene_gluten }, 'celiaquía')).toBe(esperado))

  it('diabetes usa el dato que haya y avisa del que falta', () => {
    const c = clasificarAlimento({ azucar_g: 9, indice_glucemico: null }, ['diabetes_t2'], reglas)
    expect(c.color).toBe('amarillo')
    expect(c.faltantes).toEqual([{ condicion: 'diabetes_t2', campo: 'indice_glucemico' }])
    expect(color({ azucar_g: 1, indice_glucemico: 71 }, 'diabetes_t2')).toBe('rojo')
    expect(color({}, 'diabetes_t2')).toBe('sin_informacion')
  })

  it('con varios padecimientos gana el peor, y no saber pesa más que moderar', () => {
    expect(color({ sodio_mg: 200, contiene_gluten: true }, 'hipertension', 'celiaquía')).toBe('rojo')
    expect(color({ sodio_mg: 200, contiene_gluten: null }, 'hipertension', 'celiaquía')).toBe('sin_informacion')
  })

  it('usa reglas nuevas, y un padecimiento sin reglas no sale en verde', () => {
    expect(color({ colesterol_mg: 300 }, 'colesterol')).toBe('sin_informacion')
    const nuevas = [...reglas, r('colesterol', 'colesterol_mg', 'rojo', 200)]
    expect(clasificarAlimento({ colesterol_mg: 300 }, ['colesterol'], nuevas).color).toBe('rojo')
  })

  it('una receta con un ingrediente no encontrado no sale en verde', () => {
    expect(clasificarReceta([{ sodio_mg: 1 }, null], ['hipertension'], reglas)).toBe('sin_informacion')
    expect(clasificarReceta([{ sodio_mg: 500 }, null], ['hipertension'], reglas)).toBe('rojo')
    expect(clasificarReceta([{ sodio_mg: 1 }], ['hipertension'], reglas)).toBe('verde')
    expect(clasificarReceta([], ['hipertension'], reglas)).toBe('sin_informacion')
  })
})

describe('nutrición', () => {
  it('calcula calorías, peso, porciones y exceso', () => {
    expect(caloriasDiarias({ sexo: 'M', pesoKg: 80, tallaCm: 180, edad: 30, actividad: 1.2 })).toBe(2136)
    expect(caloriasDiarias({ sexo: 'F', pesoKg: 60, tallaCm: 165, edad: 30, actividad: 1.2 })).toBe(1584)
    expect([condicionPorPeso(90, 170), condicionPorPeso(75, 170), condicionPorPeso(60, 170)]).toEqual(['obesidad', 'sobrepeso', null])
    expect(nutrienteEnGramos(19, 72, 144)).toBe(38)
    expect(nutrienteEnGramos(null, 72, 144)).toBeNull()
    expect(porcentajeDeMeta(2400, 2000)).toBe(120)
  })
})
