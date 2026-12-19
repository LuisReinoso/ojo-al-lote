// Geometría en coordenadas geográficas (WGS84, [longitud, latitud]).
// Los polígonos llegan en el formato de ArcGIS: una lista de anillos, donde los
// anillos exteriores van en sentido horario y los huecos en sentido antihorario.

const RADIO_TIERRA = 6378137; // metros, el mismo radio que usa turf.js

const rad = (g) => (g * Math.PI) / 180;

// Área con signo de un anillo, en m² (fórmula de Chamberlain y Duquette, la de turf.js).
// El signo depende del sentido del anillo; así los huecos se restan solos.
function areaAnilloConSigno(anillo) {
  const n = anillo.length;
  if (n < 3) return 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const p1 = anillo[i];
    const p2 = anillo[(i + 1) % n];
    const p3 = anillo[(i + 2) % n];
    total += (rad(p3[0]) - rad(p1[0])) * Math.sin(rad(p2[1]));
  }
  return (total * RADIO_TIERRA * RADIO_TIERRA) / 2;
}

/** Área de un polígono de ArcGIS en m². */
export function areaM2(anillos) {
  return Math.abs(anillos.reduce((s, a) => s + areaAnilloConSigno(a), 0));
}

/** Regla par-impar sobre todos los anillos: sirve para exteriores y huecos a la vez. */
export function puntoEnPoligono([x, y], anillos) {
  let dentro = false;
  for (const anillo of anillos) {
    for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
      const [xi, yi] = anillo[i];
      const [xj, yj] = anillo[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
  }
  return dentro;
}

export function caja(anillos) {
  let xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity;
  for (const a of anillos) for (const [x, y] of a) {
    if (x < xmin) xmin = x; if (x > xmax) xmax = x;
    if (y < ymin) ymin = y; if (y > ymax) ymax = y;
  }
  return { xmin, ymin, xmax, ymax };
}

/**
 * Puntos de una malla regular que caen dentro del polígono.
 * Cada punto representa la misma fracción del predio, así que contar puntos
 * dentro de una zona estima qué parte del predio está en esa zona.
 */
export function muestrear(anillos, minimo = 60) {
  const c = caja(anillos);
  for (let lado = 10; lado <= 160; lado *= 2) {
    const puntos = [];
    const dx = (c.xmax - c.xmin) / lado;
    const dy = (c.ymax - c.ymin) / lado;
    for (let i = 0; i < lado; i++) {
      for (let j = 0; j < lado; j++) {
        const p = [c.xmin + (i + 0.5) * dx, c.ymin + (j + 0.5) * dy];
        if (puntoEnPoligono(p, anillos)) puntos.push(p);
      }
    }
    if (puntos.length >= minimo || lado * 2 > 160) {
      if (puntos.length) return puntos;
    }
  }
  // Polígono degenerado: se usa el promedio de los vértices.
  const v = anillos.flat();
  return [[v.reduce((s, p) => s + p[0], 0) / v.length, v.reduce((s, p) => s + p[1], 0) / v.length]];
}

/**
 * Para cada objeto (con .anillos), la fracción de los puntos de muestra que cae dentro.
 * Devuelve los objetos con un campo nuevo `fraccion` (0 a 1).
 */
export function fracciones(puntos, objetos) {
  return objetos.map((o) => {
    const dentro = puntos.filter((p) => puntoEnPoligono(p, o.anillos)).length;
    return { ...o, fraccion: dentro / puntos.length };
  });
}

/** Un punto que cae dentro del polígono, para poner el marcador del mapa. */
export function puntoInterior(anillos) {
  const puntos = muestrear(anillos, 1);
  const c = caja(anillos);
  const centro = [(c.xmin + c.xmax) / 2, (c.ymin + c.ymax) / 2];
  if (puntoEnPoligono(centro, anillos)) return centro;
  return puntos[Math.floor(puntos.length / 2)];
}
