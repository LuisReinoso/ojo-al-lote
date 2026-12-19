// Garantías de privacidad que no pueden romperse por accidente (LOPDP art. 4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CAPAS, consultar, soloCamposPermitidos } from '../sitio/js/consultas.js';

const RAIZ = new URL('../sitio/', import.meta.url).pathname;

// Palabras que no deben aparecer en el código del sitio.
const PALABRAS_PERSONALES = ['propietario', 'cedula', 'ruc', 'telefono', 'direccion', 'correo', 'email'];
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
    // y la "dirección IP" o "dirección base" del aviso de privacidad, que no son domicilios.
    const sinAviso = texto.replace('no consultamos ni mostramos el nombre ni la cedula del dueno', '')
      .replace(/direccion (ip|base)/g, '');
    for (const p of PALABRAS_PERSONALES) {
      assert.ok(!new RegExp(`\\b${p}`).test(sinAviso), `${ruta} menciona "${p}"`);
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

test('ningún campo pedido parece un dato de persona', () => {
  const personal = /nom|name|ced|ruc|tel|dir|propiet|due|titular|contrib|mail|correo|ident/i;
  for (const [clave, capa] of Object.entries(CAPAS)) {
    for (const c of capa.campos) assert.doesNotMatch(c, personal, `${clave}.${c}`);
  }
  for (const c of LISTA_BLANCA) assert.doesNotMatch(c, personal, c);
});

test('la lista blanca no se puede pisar con parámetros', async () => {
  let cuerpo;
  const fetchImpl = async (_url, opciones) => { cuerpo = opciones.body; return { ok: true, json: async () => ({ features: [] }) }; };
  await consultar(CAPAS.predios, { where: 'predio = 1', outFields: '*' }, { fetchImpl });
  assert.equal(cuerpo.get('outFields'), CAPAS.predios.campos.join(','));
});

// Toda URL escrita en el código: o es un servicio que el sitio consulta, o es un
// enlace que la persona decide abrir. Cualquier otra (un fetch o una capa nueva
// hacia un CDN o una analítica) falla aquí.
const CARGAS = ['https://geoquito.quito.gob.ec/server/rest/services', 'https://tile.openstreetmap.org/'];
const ENLACES = new Set([
  'https://pam.quito.gob.ec/mdmq_web_irm/irm/buscarPredio.jsf',
  'https://www.openstreetmap.org/copyright',
  'https://habitat.quito.gob.ec/wp-content/uploads/2025/07/ORD-003-2024-PMDOT-PUGS.pdf',
  'https://www.sot.gob.ec/wp-content/uploads/2024/11/8.-Ley-Organica-de-Ordenamiento-Territorial-Uso-y-Gestion-del-Suelo.pdf',
  'https://www.tce.gob.ec/wp-content/uploads/2026/03/Codigo-Organico-de-Organizacion-Territorial-COOTAD.pdf',
  'https://www.funcionjudicial.gob.ec/resources/pdf/COIP.pdf',
]);

test('el JavaScript solo contiene URLs conocidas', () => {
  for (const ruta of archivos(RAIZ).filter((r) => r.endsWith('.js'))) {
    const texto = readFileSync(ruta, 'utf8');
    for (const [url] of texto.matchAll(/https?:\/\/[^'"`\s)]+/g)) {
      assert.ok(CARGAS.some((c) => url.startsWith(c)) || ENLACES.has(url), `${ruta} contiene ${url}`);
    }
  }
});

test('solo consultas.js hace peticiones de red', () => {
  for (const ruta of archivos(RAIZ).filter((r) => r.endsWith('.js') && !r.endsWith('consultas.js'))) {
    assert.doesNotMatch(readFileSync(ruta, 'utf8'), /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts/, ruta);
  }
});
