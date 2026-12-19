import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaM2, puntoEnPoligono, muestrear, fracciones, puntoInterior } from '../sitio/js/geometria.js';

// Cuadrado de 0,001° de lado junto a Quito (latitud ~ -0,2°): ~111,3 m × 111,3 m.
const x0 = -78.5, y0 = -0.2, d = 0.001;
const cuadrado = [[[x0, y0], [x0, y0 + d], [x0 + d, y0 + d], [x0 + d, y0], [x0, y0]]]; // sentido horario
const esperado = Math.pow(d * (Math.PI / 180) * 6378137, 2) * Math.cos((y0 * Math.PI) / 180);

test('área de un cuadrado pequeño en el ecuador, con error menor al 0,5 %', () => {
  const a = areaM2(cuadrado);
  assert.ok(Math.abs(a - esperado) / esperado < 0.005, `área ${a} vs ${esperado}`);
});

test('el área no depende del sentido del anillo', () => {
  const invertido = [[...cuadrado[0]].reverse()];
  assert.ok(Math.abs(areaM2(invertido) - areaM2(cuadrado)) < 1e-6);
});

test('un hueco resta su área', () => {
  const h = d / 4;
  const hueco = [[x0 + h, y0 + h], [x0 + 2 * h, y0 + h], [x0 + 2 * h, y0 + 2 * h], [x0 + h, y0 + 2 * h], [x0 + h, y0 + h]]; // antihorario
  const a = areaM2([cuadrado[0], hueco]);
  assert.ok(Math.abs(a - esperado * (1 - 1 / 16)) / esperado < 0.005);
  assert.equal(puntoEnPoligono([x0 + 1.5 * h, y0 + 1.5 * h], [cuadrado[0], hueco]), false);
});

test('punto dentro y fuera', () => {
  assert.equal(puntoEnPoligono([x0 + d / 2, y0 + d / 2], cuadrado), true);
  assert.equal(puntoEnPoligono([x0 - d / 2, y0 + d / 2], cuadrado), false);
});

test('fracciones: la mitad izquierda del predio cubre ~50 %', () => {
  const izquierda = [[[x0 - 1, y0 - 1], [x0 - 1, y0 + 1], [x0 + d / 2, y0 + 1], [x0 + d / 2, y0 - 1], [x0 - 1, y0 - 1]]];
  const puntos = muestrear(cuadrado);
  const [z] = fracciones(puntos, [{ anillos: izquierda }]);
  assert.ok(Math.abs(z.fraccion - 0.5) < 0.05, `fracción ${z.fraccion}`);
});

test('el punto interior cae dentro aun en un polígono en forma de L', () => {
  const L = [[[0, 0], [0, 3], [1, 3], [1, 1], [3, 1], [3, 0], [0, 0]]];
  assert.equal(puntoEnPoligono(puntoInterior(L), L), true);
});
