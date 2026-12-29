import { ICONOS } from './iconos'

export const NIVELES = { verde: 'Consumo libre', amarillo: 'Moderar', rojo: 'Evitar' }

export const PADECIMIENTOS = {
  diabetes_t2:  { nombre: 'Diabetes',     icono: 'droplet' },
  hipertension: { nombre: 'Hipertensión', icono: 'heart-pulse' },
  celiaquía:    { nombre: 'Celiaquía',    icono: 'wheat-off' },
  sobrepeso:    { nombre: 'Sobrepeso',    icono: 'scale' },
  obesidad:     { nombre: 'Obesidad',     icono: 'scale' },
}
// Los que se calculan con el IMC y no se marcan a mano
export const POR_IMC = ['sobrepeso', 'obesidad']

export const ICONOS_PADECIMIENTO = [
  'stethoscope', 'droplet', 'heart-pulse', 'wheat-off', 'scale', 'activity', 'pill',
  'milk-off', 'nut-off', 'fish-off', 'candy-off', 'bone', 'brain',
]
// En la base puede haber emojis de la versión anterior: esos se cambian por el icono de su clave
export const iconoPadecimiento = (clave, guardado) =>
  ICONOS[guardado] ? guardado : PADECIMIENTOS[clave]?.icono || 'stethoscope'

export const activos = condiciones => Object.keys(condiciones || {}).filter(k => condiciones[k] && k !== 'ninguna')

export const COMIDAS = [
  { key: 'desayuno', label: 'Desayuno', icono: 'sunrise' },
  { key: 'comida',   label: 'Comida',   icono: 'sun' },
  { key: 'cena',     label: 'Cena',     icono: 'moon' },
  { key: 'snack',    label: 'Snack',    icono: 'cookie' },
]
export const comida = key => COMIDAS.find(c => c.key === key) || { key, label: key, icono: 'utensils' }

export const num = n => (n == null || n === '' || isNaN(n) ? '—' : Number(n).toLocaleString('es-MX', { maximumFractionDigits: 1 }))
export const iniciales = nombre =>
  (nombre || '?').trim().split(/\s+/).slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('')

export const ACTIVIDAD = [
  { v: '1.2',   t: 'Sedentario (poco o sin ejercicio)' },
  { v: '1.375', t: 'Ligero (1 a 3 días por semana)' },
  { v: '1.55',  t: 'Moderado (3 a 5 días por semana)' },
  { v: '1.725', t: 'Activo (6 a 7 días por semana)' },
  { v: '1.9',   t: 'Muy activo (dos veces al día o trabajo físico)' },
]
