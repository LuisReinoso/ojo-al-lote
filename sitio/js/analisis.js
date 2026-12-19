// Flujo completo: predio → zonificación, regularización y riesgos → semáforo.
// Lo usan la página (app.js) y la verificación en vivo (scripts/verificar-en-vivo.js).

import { CAPAS, CAPAS_DE_RIESGO, predioPorNumero, predioPorPunto, capaSobrePredio } from './consultas.js';
import { areaM2, muestrear, fracciones } from './geometria.js';
import { evaluar } from './reglas.js';

export function fechaDeHoy(d = new Date()) {
  return new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}

/**
 * @param {{numero?: string|number, punto?: {lat:number, lon:number}}} buscar
 * @param {object} [o]
 * @param {number|null} [o.areaAnunciada]
 * @param {(etapa:string, datos?:object)=>void} [o.alProgresar]
 * @param {typeof fetch} [o.fetchImpl]
 * @param {AbortSignal} [o.signal]
 */
export async function analizar(buscar, { areaAnunciada = null, alProgresar = () => {}, fetchImpl, signal } = {}) {
  const red = { fetchImpl, signal };
  alProgresar('predio');
  const p = buscar.numero != null
    ? await predioPorNumero(buscar.numero, red)
    : await predioPorPunto(buscar.punto.lat, buscar.punto.lon, red);
  if (!p) return { encontrado: false };

  const anillos = p.anillos;
  const predio = {
    numero: p.atributos.predio,
    estado: p.atributos.estado,
    parroquia: p.atributos.parroquia,
    areaM2: areaM2(anillos),
    anillos,
  };
  alProgresar('predio-listo', { predio });

  const puntos = muestrear(anillos);
  const sobre = async (clave) => fracciones(puntos, await capaSobrePredio(clave, anillos, red));

  // La zonificación decide el semáforo: va primero. Los riesgos tardan más (capas grandes).
  alProgresar('zonificacion');
  const [zonas, regularizacion] = await Promise.all([sobre('zonificacion'), sobre('regularizacion')]);
  alProgresar('riesgos');
  const resultadosRiesgo = await Promise.allSettled(CAPAS_DE_RIESGO.map(sobre));

  const riesgos = {};
  const riesgosFallidos = [];
  CAPAS_DE_RIESGO.forEach((clave, i) => {
    const r = resultadosRiesgo[i];
    if (r.status === 'fulfilled') {
      const nombre = CAPAS[clave].nombre.replace(/^PUGS 2024: /, '');
      riesgos[clave] = { nombre: nombre[0].toUpperCase() + nombre.slice(1), campoNivel: CAPAS[clave].nivel, objetos: r.value };
    } else {
      riesgosFallidos.push(CAPAS[clave].nombre);
    }
  });

  const fecha = fechaDeHoy();
  const resultado = evaluar({ predio, zonas, regularizacion, riesgos, areaAnunciada, fecha });
  return { encontrado: true, predio, zonas, regularizacion, riesgos, riesgosFallidos, resultado, fecha };
}
