import { crearPool } from '../src/bd.js'
import { cargarCatalogo } from './catalogo.js'

const url = process.env.DATABASE_URL
if (!url) throw new Error('Falta DATABASE_URL en backend/.env')
const pool = crearPool(url)
const n = await cargarCatalogo(pool)
console.log(n ? `${n} alimentos cargados` : 'Ya había alimentos; no se cambió nada')
await pool.end()
