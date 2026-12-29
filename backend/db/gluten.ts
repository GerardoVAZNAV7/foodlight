/**
 * La columna contiene_gluten del archivo original se llenó por grupo: TRUE para todos los
 * cereales y FALSE para todo lo demás. Por eso no se puede usar tal cual en ningún sentido.
 * Aquí se decide por nombre; ante la duda queda null ("no se sabe"), nunca false.
 * Un nutriólogo debe confirmar estas listas.
 */
const GRUPOS_CEREALES = new Set(['8', '9'])
const GRUPO_AZUCARES_CON_GRASA = '5' // chocolates, moles, flanes: casi todo procesado

// Fuera de los cereales, los que sí llevan trigo o cebada.
const CON_GLUTEN = new Set(['Cerveza', 'Cerveza light', 'Trigo germinado', 'Chocolate con galleta y caramelo',
  'Chocolate Kit Kat', 'Chocolate Twix', 'Chocolate Ferrero Rocher', 'Chocolate Kinder Deiice', 'Kinder Delice',
  'Cacahuate japonés', 'KKwate Sabritas Japonés'])

// Productos procesados que pueden llevar harina, malta o espesantes según la marca o la receta.
const PROCESADO = new RegExp([
  'surir?mi', 'empan', 'salchich', 'jam[oó]n', 'mortadela', 'salami', 'pat[eé](?= |$)', 'chorizo', 'longaniza', 'hamburg',
  'nugget', 'dedos mozz', 'palitos', 'morcilla', 'moronga', 'queso de puerco', 'pastel', 'sopa', 'caldo', 'consom', 'maggy',
  'concentrado de pollo', 'sazonar', 'salsa', 'crema de', 'mole\\b', 'pipi[aá]n', 'aderezo', 'vinagreta', 'mostaza en polvo',
  'mostaza$', 'mostaza dij', '\\bdip\\b', 'miso', 'texturiz', 'vegetarian', 'imitaci', 'guisad', 'en tomate', 'papilla',
  'harina', 'galleta', 'oblea', 'chocolat', 'crunch', 'bubulubu', 'bomb[oó]n', 'borrachos', 'boost', 'helado', 'malte', 'flan',
  'pud[ií]n', 'natilla', 'pralin', 'levadura', 'curry', 'whisk', 'ginebra', 'vodka', 'licor de caf',
  'frit[oa]s?\\b', 'crispy', 'nuguet', 'palomitas de pollo', 'milanesa', 'anillos de', 'falafel', 'botana', 'alitas de pollo enchiladas',
  'chilorio', 'chistorra', 'pep+eron', 'peperami', 'pastrami', 'come?d beef', 'corned', 'queso de soya', 'sustituto', 'velveta', 'chee[sz]e? ?w',
  'queso l[ií]quido', 'para nachos', 'fondue', 'fundido', 'malleada', 'capuchino', 'rompope', 'wasab', 'confitad', 'gomi', 'panditas', 'skwink',
  'chewy', 'chicloso', 'cray[oó]n',
].join('|'), 'i')

// Dentro de los cereales: granos y tubérculos naturales, sin gluten.
const NATURAL_SIN_GLUTEN = new RegExp('^(?:' + [
  'arroz (?:integral |salvaje |precocido |pulido )?(?:cocido|crudo)', 'arroz para sushi',
  'elote(?: amarillo| blanco)?(?: congelado| desgranado)?(?: cocido| crudo)?',
  'ma[ií]z(?: amarillo| azul| blanco| cacahuacintle| cacahuazintle| palomero| pozolera)?(?: cocido)?',
  'papa (?:al horno (?:con|sin) c[aá]scara|cocida(?: sin c[aá]scara)?|de agua|de cambray|hervida (?:con piel|pelada)|picada|roja cruda)',
  'c[aá]scara de papa cruda', 'camote(?: al horno| amarillo| cocido| largo)?',
  'tortilla de ma[ií]z(?: amarillo| azul o negro| blanco)?', 'masa de ma[ií]z(?: amarillo| blanco)?', 'nixtamal',
  'amaranto (?:cocido|tostado)', 'quinoa cruda', 'mijo (?:cocido|crudo)', 'sorgo', 'yuca', 'malanga', 'ñame', 'linaza',
].join('|') + ')$', 'i')

// Cereales sin trigo en el nombre pero procesados: depende de la marca o de la contaminación cruzada.
const CEREAL_DUDOSO = /arroz|ma[ií]z|elote|papas?\b|camote|amaranto|alegr[ií]a|quinoa|mijo|sorgo|tapioca|sag[uú]|yuqu|nixtamal|palomitas|tostada|totopos|tamal|atole|mai?l?zena|maicena|alforf[oó]n|trigo negro|nopal|masa para tortillas|chips de pl[aá]tano|cúrcuma|\bmaca\b|chayote|uchepos|pinole|tlacoyo|\bsope\b|tostitos|cheetos|dor[il]tos|\bfritos\b|sabri[tl]as|ruffles|nachos|churritos? (?:con chile|barcel)|barcel churritos|crujitos|chalupa|galletas de maíz horneadas|harina de (?:cacahuate|girasol|s[eé]samo|soya|algod[oó]n)/i
const CEREAL_CON_GLUTEN = /trigo(?! negro)|cebada|centeno|malta|galletas? (?!de maíz)|\bpan\b|kellogg|hojuelas de maíz y trigo/i

export function contieneGluten(nombre: string, grupo: string): boolean | null {
  if (CON_GLUTEN.has(nombre)) return true
  if (GRUPOS_CEREALES.has(grupo)) {
    if (NATURAL_SIN_GLUTEN.test(nombre)) return false
    return CEREAL_DUDOSO.test(nombre) && !CEREAL_CON_GLUTEN.test(nombre) ? null : true
  }
  return grupo === GRUPO_AZUCARES_CON_GRASA || PROCESADO.test(nombre) ? null : false
}
