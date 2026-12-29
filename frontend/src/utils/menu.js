// tecla: atajo con Alt. movil: aparece en la barra de abajo
export const MENU_PACIENTE = [
  { ruta: '/semaforo', texto: 'Semáforo', icono: 'semaforo',     tecla: 'S', movil: true },
  { ruta: '/recetas',  texto: 'Recetas',  icono: 'utensils',     tecla: 'R', movil: true },
  { ruta: '/diario',   texto: 'Diario',   icono: 'notebook-pen', tecla: 'D', movil: true },
  { ruta: '/reportes', texto: 'Reportes', icono: 'chart-column', tecla: 'F', movil: true },
  { ruta: '/perfil',   texto: 'Perfil',   icono: 'user',         tecla: 'P', movil: true },
]
export const MENU_ESPECIALISTA = [
  { ruta: '/dashboard',         texto: 'Pacientes',     icono: 'users',        tecla: 'D', movil: true, incluye: '/esp/paciente/' },
  { ruta: '/esp/dietas',        texto: 'Dietas',        icono: 'salad',        tecla: 'I', movil: true },
  { ruta: '/esp/recetas',       texto: 'Recetas',       icono: 'utensils',     tecla: 'E', movil: true },
  { ruta: '/esp/reportes',      texto: 'Reportes',      icono: 'chart-column', tecla: 'R', movil: true },
  { ruta: '/esp/alimentos',     texto: 'Alimentos',     icono: 'apple',        tecla: 'A', grupo: 'Catálogos' },
  { ruta: '/esp/padecimientos', texto: 'Padecimientos', icono: 'stethoscope',  tecla: 'P', grupo: 'Catálogos' },
  { ruta: '/esp/perfil',        texto: 'Mi perfil',     icono: 'user',         tecla: 'M', oculto: true },
]
export const MAS = { ruta: '/esp/mas', texto: 'Más', icono: 'ellipsis' }
