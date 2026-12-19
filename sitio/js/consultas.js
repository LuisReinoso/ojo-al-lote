// Consultas en vivo a los servicios públicos del Municipio de Quito (geoquito).
// El navegador de la persona consulta directo al Municipio: este sitio no tiene
// servidor y no guarda nada.
//
// PRIVACIDAD (LOPDP art. 4): cada capa tiene una LISTA BLANCA de campos.
// Ninguno es un dato personal. Nunca se consultan datos del dueño.
// tests/privacidad.test.js lo comprueba.

const BASE = 'https://geoquito.quito.gob.ec/server/rest/services';
const PUGS = `${BASE}/web_reference_dmot/plan_de_uso_y_gestion_del_suelo_2024/MapServer`;

export const CAPAS = Object.freeze({
  predios: {
    nombre: 'Catastro de predios (febrero 2026)',
    url: `${BASE}/Hosted/predios_2026_feb/FeatureServer/5`,
    campos: ['predio', 'estado', 'parroquia'],
  },
  zonificacion: {
    nombre: 'PUGS 2024: uso de suelo y edificabilidad',
    url: `${PUGS}/60`,
    campos: ['clasifica', 'subclasif', 'leyenda', 'lot_min_ba', 'cod_edi_ba', 'pisos_ba', 'cos_pb_ba'],
  },
  regularizacion: {
    nombre: 'PUGS 2024: declaratoria de regularización prioritaria',
    url: `${PUGS}/90`,
    campos: ['OBJECTID'], // solo se necesita saber si toca el predio; el nombre del sector no se pide
  },
  movimientosEnMasa: {
    nombre: 'PUGS 2024: susceptibilidad a movimientos en masa',
    url: `${PUGS}/18`,
    campos: ['nvl_dazmm'],
    nivel: 'nvl_dazmm',
  },
  inundaciones: {
    nombre: 'PUGS 2024: susceptibilidad a inundaciones',
    url: `${PUGS}/19`,
    campos: ['nvl_dazin'],
    nivel: 'nvl_dazin',
  },
  subsidencia: {
    nombre: 'PUGS 2024: susceptibilidad a subsidencias (hundimientos)',
    url: `${PUGS}/20`,
    campos: ['susc_rel'],
    nivel: 'susc_rel',
  },
  flujosVolcanicos: {
    nombre: 'PUGS 2024: amenaza de flujos volcánicos',
    url: `${PUGS}/22`,
    campos: ['nvl_dazvo'],
    nivel: 'nvl_dazvo',
  },
});

export const CAPAS_DE_RIESGO = ['movimientosEnMasa', 'inundaciones', 'subsidencia', 'flujosVolcanicos'];

// Simplificación de las geometrías que devuelve el servidor: ~2 m. Basta para
// estimar fracciones y reduce el tamaño de la respuesta.
const SIMPLIFICACION_GRADOS = '0.00002';

/** Consulta una capa. Usa POST para que las geometrías largas no rompan la URL. */
export async function consultar(capa, parametros, { fetchImpl = fetch, signal } = {}) {
  // outFields va después de los parámetros: ningún llamador puede pisar la lista blanca.
  const cuerpo = new URLSearchParams({
    f: 'json',
    returnGeometry: 'true',
    outSR: '4326',
    ...parametros,
    outFields: capa.campos.join(','),
  });
  const r = await fetchImpl(`${capa.url}/query`, { method: 'POST', body: cuerpo, signal });
  if (!r.ok) throw new Error(`El servicio del Municipio respondió ${r.status}.`);
  const datos = await r.json();
  if (datos.error) throw new Error(`El servicio del Municipio respondió: ${datos.error.message}`);
  return (datos.features || []).map((f) => ({
    atributos: soloCamposPermitidos(f.attributes || {}, capa.campos),
    anillos: f.geometry?.rings || [],
  }));
}

/** Segunda barrera: aunque el servidor devuelva más campos, solo pasan los permitidos. */
export function soloCamposPermitidos(atributos, campos) {
  const limpio = {};
  for (const c of campos) if (c in atributos) limpio[c] = atributos[c];
  return limpio;
}

/** Normaliza lo que escribe la persona: "0123456", " 123.456 " → 123456. */
export function numeroDePredio(texto) {
  const limpio = String(texto ?? '').replace(/[\s.]/g, '');
  if (!/^\d{1,9}$/.test(limpio)) return null;
  const n = Number(limpio);
  return n > 0 ? n : null;
}

export async function predioPorNumero(numero, opciones) {
  const n = numeroDePredio(numero);
  if (n === null) throw new Error('Escriba solo los dígitos del número de predio.');
  const r = await consultar(CAPAS.predios, { where: `predio = ${n}` }, opciones);
  return r[0] || null;
}

export async function predioPorPunto(lat, lon, opciones) {
  const r = await consultar(
    CAPAS.predios,
    {
      geometry: JSON.stringify({ x: lon, y: lat, spatialReference: { wkid: 4326 } }),
      geometryType: 'esriGeometryPoint',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
    },
    opciones,
  );
  return r[0] || null;
}

/** Objetos de una capa que tocan el predio, con su geometría. */
export function capaSobrePredio(clave, anillosPredio, opciones) {
  return consultar(
    CAPAS[clave],
    {
      geometry: JSON.stringify({ rings: anillosPredio, spatialReference: { wkid: 4326 } }),
      geometryType: 'esriGeometryPolygon',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      maxAllowableOffset: SIMPLIFICACION_GRADOS,
      geometryPrecision: '6',
    },
    opciones,
  );
}
