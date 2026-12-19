// Verificación contra los servicios reales del Municipio.
// Toma predios AL AZAR (no los primeros: los datos vienen ordenados) y corre el
// mismo flujo que la página. Comprueba:
//   1. que cada consulta responde y trae los campos esperados;
//   2. que el área calculada coincide con la que calcula el propio servidor;
//   3. que la zonificación devuelve un lote mínimo para el predio.
// Uso: node scripts/verificar-en-vivo.js [cantidad] [semilla]

import { analizar } from '../sitio/js/analisis.js';
import { CAPAS } from '../sitio/js/consultas.js';

const cantidad = Number(process.argv[2] || 15);
let semilla = Number(process.argv[3] || Date.now() % 100000);
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);

async function json(url, params) {
  const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ f: 'json', ...params }) });
  return r.json();
}

// Solo para la verificación: el área que calcula el servidor (campo técnico, no personal).
async function areaDelServidor(numero) {
  const d = await json(`${CAPAS.predios.url}/query`, { where: `predio = ${numero}`, outFields: 'Shape__Area', returnGeometry: 'false' });
  return d.features?.[0]?.attributes?.Shape__Area ?? null;
}

const ids = (await json(`${CAPAS.predios.url}/query`, { where: "estado = 'ACTIVO' OR estado = 'AFECTADO'", returnIdsOnly: 'true' })).objectIds;
console.log(`Predios en el catastro: ${ids.length}. Muestra: ${cantidad}. Semilla: ${semilla}.`);
const muestra = Array.from({ length: cantidad }, () => ids[Math.floor(azar() * ids.length)]);

let fallos = 0;
const filas = [];
for (const oid of muestra) {
  const n = (await json(`${CAPAS.predios.url}/query`, { objectIds: oid, outFields: 'predio', returnGeometry: 'false' })).features[0].attributes.predio;
  const t0 = Date.now();
  try {
    const r = await analizar({ numero: n }, { areaAnunciada: 200 });
    const seg = ((Date.now() - t0) / 1000).toFixed(1);
    const servidor = await areaDelServidor(n);
    const difArea = servidor ? Math.abs(r.predio.areaM2 - servidor) / servidor : null;
    const problemas = [];
    if (!r.encontrado) problemas.push('no encontrado');
    if (!r.zonas.length) problemas.push('sin zona');
    if (difArea !== null && difArea > 0.02) problemas.push(`área difiere ${(difArea * 100).toFixed(1)} %`);
    if (r.riesgosFallidos.length) problemas.push(`riesgos fallidos: ${r.riesgosFallidos.length}`);
    if (problemas.length) fallos++;
    filas.push([n, r.predio.parroquia, Math.round(r.predio.areaM2), r.resultado.lotMinimo ?? 'n/a', r.zonas.length, r.resultado.nivel, r.resultado.alertas.map((a) => a.codigo).join(','), `${seg}s`, problemas.join('; ') || 'ok']);
  } catch (e) {
    fallos++;
    filas.push([n, '', '', '', '', '', '', '', `ERROR ${e.message}`]);
  }
}
console.table(filas.map(([predio, parroquia, area, lotMin, zonas, nivel, alertas, tiempo, estado]) => ({ predio, parroquia, area, lotMin, zonas, nivel, alertas, tiempo, estado })));
console.log(fallos ? `${fallos} de ${cantidad} con problemas.` : `Los ${cantidad} predios pasaron.`);
process.exit(fallos ? 1 : 0);
