import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluar, lotMinimo, zonasRelevantes, TOLERANCIA } from '../sitio/js/reglas.js';

const zona = (lot, fraccion = 1, extra = {}) => ({ atributos: { lot_min_ba: lot, clasifica: 'SU', ...extra }, fraccion });
const predio = (areaM2, estado = 'ACTIVO') => ({ numero: 123, estado, parroquia: 'GUAYLLABAMBA', areaM2 });
const codigos = (r) => r.alertas.map((a) => a.codigo);
const base = { fecha: '25/11/2026' };

test('lote de 200 m² en zona de 600 m², dentro de un predio de 2,4 ha', () => {
  const r = evaluar({ ...base, predio: predio(24000), zonas: [zona('600')], areaAnunciada: 200 });
  assert.equal(r.nivel, 'revisar');
  assert.ok(codigos(r).includes('BAJO_MINIMO'));
  assert.ok(codigos(r).includes('PARTE_DEL_PREDIO'));
});

test('la tolerancia del 10 % del art. 146 no dispara la alerta fuerte', () => {
  const r = evaluar({ ...base, predio: predio(5000), zonas: [zona('600')], areaAnunciada: 560 });
  assert.ok(codigos(r).includes('EN_TOLERANCIA'));
  assert.ok(!codigos(r).includes('BAJO_MINIMO'));
});

test('justo en el límite de la tolerancia: 540 m² en zona de 600 m² no es BAJO_MINIMO', () => {
  const limite = 600 * (1 - TOLERANCIA);
  const r = evaluar({ ...base, predio: predio(5000), zonas: [zona('600')], areaAnunciada: limite });
  assert.ok(!codigos(r).includes('BAJO_MINIMO'));
});

test('art. 146: el lote mínimo es para dividir; un lote existente completo bajo el mínimo es solo informativo', () => {
  // Caso real de la verificación en vivo: predio de 149 m² en zona de 300 m².
  const r = evaluar({ ...base, predio: predio(149), zonas: [zona('300')], areaAnunciada: 150 });
  assert.deepEqual(codigos(r), ['LOTE_EXISTENTE_BAJO_MINIMO']);
  assert.equal(r.nivel, 'sin-alertas');
});

test('si el anuncio dice más metros que el predio, pide confirmar', () => {
  // Caso real de la verificación en vivo: anuncio de 200 m² sobre un predio de 128 m².
  const r = evaluar({ ...base, predio: predio(128), zonas: [zona('200')], areaAnunciada: 200 });
  assert.ok(codigos(r).includes('AREA_MAYOR_QUE_PREDIO'));
  assert.equal(r.nivel, 'preguntar');
});

test('un lote que cumple y es todo el predio queda sin alertas', () => {
  const r = evaluar({ ...base, predio: predio(1020), zonas: [zona('1000')], areaAnunciada: 1000 });
  assert.equal(r.nivel, 'sin-alertas');
  assert.deepEqual(codigos(r), []);
});

test('sin área anunciada pide el dato y no inventa alertas de tamaño', () => {
  const r = evaluar({ ...base, predio: predio(1000), zonas: [zona('600')] });
  assert.deepEqual(codigos(r), ['SIN_AREA']);
  assert.equal(r.nivel, 'sin-alertas');
});

test('"No aplica" no se trata como número', () => {
  assert.equal(lotMinimo(zona('No aplica')), null);
  assert.equal(lotMinimo(zona('25000')), 25000);
  const r = evaluar({ ...base, predio: predio(5000), zonas: [zona('No aplica')], areaAnunciada: 5000 });
  assert.ok(codigos(r).includes('SIN_LOTE_MINIMO'));
});

test('los bordes de polígonos (menos del 5 %) no cuentan como otra zona', () => {
  const zonas = [zona('600', 0.97), zona('200', 0.03)];
  assert.equal(zonasRelevantes(zonas).length, 1);
  const r = evaluar({ ...base, predio: predio(600), zonas, areaAnunciada: 600 });
  assert.ok(!codigos(r).includes('VARIAS_ZONAS'));
});

test('dos zonas reales con mínimos distintos piden revisar el IRM', () => {
  const r = evaluar({ ...base, predio: predio(2000), zonas: [zona('600', 0.6), zona('1000', 0.4)], areaAnunciada: 2000 });
  assert.ok(codigos(r).includes('VARIAS_ZONAS'));
});

test('riesgo alto en más del 5 % del predio genera alerta; riesgo bajo no', () => {
  const riesgos = {
    movimientosEnMasa: {
      nombre: 'Susceptibilidad a movimientos en masa',
      campoNivel: 'nvl_dazmm',
      objetos: [
        { atributos: { nvl_dazmm: 'Alto' }, fraccion: 0.3 },
        { atributos: { nvl_dazmm: 'Bajo' }, fraccion: 0.7 },
      ],
    },
    inundaciones: { nombre: 'Inundaciones', campoNivel: 'nvl_dazin', objetos: [{ atributos: { nvl_dazin: 'Bajo' }, fraccion: 1 }] },
  };
  const r = evaluar({ ...base, predio: predio(600), zonas: [zona('600')], riesgos, areaAnunciada: 600 });
  assert.deepEqual(codigos(r), ['RIESGO_movimientosEnMasa']);
  assert.match(r.alertas[0].texto, /30 %/);
});

test('regularización prioritaria y predio afectado piden preguntar', () => {
  const r = evaluar({
    ...base,
    predio: predio(600, 'AFECTADO'),
    zonas: [zona('600')],
    regularizacion: [{ atributos: {}, fraccion: 1 }],
    areaAnunciada: 600,
  });
  assert.ok(codigos(r).includes('REGULARIZACION'));
  assert.ok(codigos(r).includes('PREDIO_AFECTADO'));
  assert.equal(r.nivel, 'preguntar');
});

test('las alertas fuertes van primero', () => {
  const r = evaluar({ ...base, predio: predio(24000), zonas: [zona('600', 1, { clasifica: 'SRU' })], areaAnunciada: 200 });
  const niveles = r.alertas.map((a) => a.nivel);
  assert.deepEqual(niveles, [...niveles].sort((x, y) => ({ alto: 0, medio: 1, info: 2 })[x] - ({ alto: 0, medio: 1, info: 2 })[y]));
});

test('redacción segura: ninguna alerta usa palabras que imputan delitos', () => {
  const prohibidas = /ilegal|estafa|fraude|traficante|delito|delincuente/i;
  const casos = [
    evaluar({ ...base, predio: predio(24000, 'AFECTADO'), zonas: [zona('600', 0.6), zona('No aplica', 0.4, { clasifica: 'SRU' })],
      regularizacion: [{ atributos: {}, fraccion: 1 }], areaAnunciada: 200 }),
    evaluar({ ...base, predio: predio(5000), zonas: [zona('600')], areaAnunciada: 560 }),
    evaluar({ ...base, predio: predio(149), zonas: [zona('300')], areaAnunciada: 150 }),
    evaluar({ ...base, predio: predio(128), zonas: [zona('200')], areaAnunciada: 200 }),
    evaluar({ ...base, predio: predio(560), zonas: [] }),
  ];
  for (const r of casos) for (const a of r.alertas) {
    assert.doesNotMatch(a.titulo, prohibidas, a.codigo);
    assert.doesNotMatch(a.texto, prohibidas, a.codigo);
  }
});

test('cada alerta con cifra del PUGS lleva la fecha de consulta', () => {
  const r = evaluar({ ...base, predio: predio(24000), zonas: [zona('600')], areaAnunciada: 200 });
  const bajo = r.alertas.find((a) => a.codigo === 'BAJO_MINIMO');
  assert.match(bajo.texto, /25\/11\/2026/);
  assert.ok(bajo.base.length > 0 && bajo.base.every((b) => b.url.startsWith('https://')));
});
