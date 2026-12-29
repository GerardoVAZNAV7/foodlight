import pg from 'pg'

// PostgreSQL entrega numeric como texto; aquí todos caben sin pérdida en number.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number)
// Una fecha sin hora se queda como texto: convertirla a Date la recorre según la zona horaria.
pg.types.setTypeParser(pg.types.builtins.DATE, v => v)

/** Lo mínimo que usan las consultas; así las pruebas pueden usar otra conexión. */
export interface BaseDatos {
  query<T>(sql: string, valores?: unknown[]): Promise<{ rows: T[] }>
}

export function crearPool(url: string): pg.Pool {
  return new pg.Pool({ connectionString: url })
}
