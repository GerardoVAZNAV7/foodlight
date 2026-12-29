/** Piezas de validación que comparten las rutas. */
export const texto = (max: number) => ({ type: ['string', 'null'], maxLength: max })
export const obligatorio = (max: number) => ({ type: 'string', minLength: 1, maxLength: max, pattern: '\\S' })
export const numero = { type: ['number', 'null'], minimum: 0, maximum: 1e6 }
export const entero = { type: ['integer', 'null'], minimum: 0, maximum: 1e6 }
export const logico = { type: 'boolean' }
export const uuid = { type: 'string', format: 'uuid' }
export const fecha = { type: 'string', format: 'date' }
export const COMIDA = { enum: ['desayuno', 'comida', 'cena', 'snack'] }

export const objeto = (properties: Record<string, object>, required: string[] = []) =>
  ({ type: 'object', additionalProperties: false, properties, required })

export const idEntero = objeto({ id: { type: 'integer', minimum: 1, maximum: 2147483647 } }, ['id'])
export const idUuid = objeto({ id: uuid }, ['id'])
export const rangoFechas = objeto({ desde: fecha, hasta: fecha }, ['desde', 'hasta'])
