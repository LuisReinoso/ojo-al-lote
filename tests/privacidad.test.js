// Garantías de privacidad que no pueden romperse por accidente (LOPDP art. 4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CAPAS, soloCamposPermitidos } from '../sitio/js/consultas.js';

const RAIZ = new URL('../sitio/', import.meta.url).pathname;

// Palabras que no deben aparecer en el código del sitio.
const PALABRAS_PERSONALES = ['propietario', 'cedula'];
const sinTildes = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Únicos servicios que el sitio puede consultar. Cualquier otra capa falla la prueba.
const URLS_PERMITIDAS = new Set([
  'https://geoquito.quito.gob.ec/server/rest/services/Hosted/predios_2026_feb/FeatureServer/5',
  ...[60, 90, 18, 19, 20, 22].map(
    (n) => `https://geoquito.quito.gob.ec/server/rest/services/web_reference_dmot/plan_de_uso_y_gestion_del_suelo_2024/MapServer/${n}`,
  ),
]);

const LISTA_BLANCA = new Set([
  'predio', 'estado', 'parroquia',
  'clasifica', 'subclasif', 'leyenda', 'lot_min_ba', 'cod_edi_ba', 'pisos_ba', 'cos_pb_ba',
  'OBJECTID', 'nvl_dazmm', 'nvl_dazin', 'susc_rel', 'nvl_dazvo',
]);

function archivos(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) return e.name === 'vendor' ? [] : archivos(ruta);
    return /\.(js|html)$/.test(e.name) ? [ruta] : [];
  });
}

test('cada capa pide solo campos de la lista blanca, nunca "*"', () => {
  for (const [clave, capa] of Object.entries(CAPAS)) {
    assert.ok(capa.campos.length > 0, clave);
    for (const c of capa.campos) {
      assert.notEqual(c, '*', `${clave} pide todos los campos`);
      assert.ok(LISTA_BLANCA.has(c), `${clave}.${c} no está en la lista blanca`);
    }
  }
});

test('cada capa es uno de los servicios permitidos', () => {
  for (const [clave, capa] of Object.entries(CAPAS)) {
    assert.ok(URLS_PERMITIDAS.has(capa.url), `${clave} usa un servicio no permitido: ${capa.url}`);
  }
});

test('el código del sitio no menciona datos personales', () => {
  for (const ruta of archivos(RAIZ)) {
    const texto = sinTildes(readFileSync(ruta, 'utf8').toLowerCase());
    // Se permite la frase del aviso de privacidad que dice que NO se muestra la cédula.
    const sinAviso = texto.replace('no consultamos ni mostramos el nombre ni la cedula del dueno', '');
    for (const p of PALABRAS_PERSONALES) {
      assert.ok(!sinAviso.includes(p), `${ruta} menciona "${p}"`);
    }
  }
});

test('si el servidor devuelve campos de más, se descartan', () => {
  const limpio = soloCamposPermitidos({ predio: 1, nombre: 'X', documento: '17' }, CAPAS.predios.campos);
  assert.deepEqual(limpio, { predio: 1 });
});

test('el sitio no carga recursos de terceros salvo los teselas del mapa', () => {
  const permitidos = ['https://geoquito.quito.gob.ec/', 'https://tile.openstreetmap.org/', 'https://www.openstreetmap.org/'];
  for (const ruta of archivos(RAIZ)) {
    const texto = readFileSync(ruta, 'utf8');
    for (const m of texto.matchAll(/(?:src|href)\s*=\s*["'](https?:\/\/[^"']+)/g)) {
      const url = m[1];
      const esEnlace = /href/.test(m[0]);
      if (esEnlace) continue; // los enlaces que la persona decide abrir no cargan nada solos
      assert.ok(permitidos.some((p) => url.startsWith(p)), `${ruta} carga ${url}`);
    }
  }
});

test('el sitio no usa cookies ni almacenamiento local', () => {
  for (const ruta of archivos(RAIZ)) {
    const texto = readFileSync(ruta, 'utf8');
    assert.doesNotMatch(texto, /document\.cookie|localStorage|sessionStorage|indexedDB/, ruta);
  }
});
