// Reglas del semáforo. Funciones puras: reciben datos, devuelven alertas.
//
// Reglas de redacción (docs/marco-legal.md, sección 5):
// - Se describe el PREDIO, nunca a una persona o empresa.
// - No se usa "ilegal", "estafa", "fraude", "traficante" ni "delito". Un lote bajo el mínimo puede
//   ser anterior a la norma o estar regularizado.
// - Cada cifra lleva su fuente y la fecha de consulta.

export const TOLERANCIA = 0.10; // PUGS Ord. 003-2024, art. 146: 10 % del área y frente mínimos
export const UMBRAL_BORDE = 0.05; // fracciones menores son bordes de polígonos, no zonas reales

export const FUENTES = Object.freeze({
  pugs: {
    nombre: 'Ordenanza PMDOT-PUGS 003-2024 (Quito)',
    url: 'https://habitat.quito.gob.ec/wp-content/uploads/2025/07/ORD-003-2024-PMDOT-PUGS.pdf',
  },
  lootugs: {
    nombre: 'Ley Orgánica de Ordenamiento Territorial, Uso y Gestión de Suelo (LOOTUGS)',
    url: 'https://www.sot.gob.ec/wp-content/uploads/2024/11/8.-Ley-Organica-de-Ordenamiento-Territorial-Uso-y-Gestion-del-Suelo.pdf',
  },
  cootad: {
    nombre: 'Código Orgánico de Organización Territorial (COOTAD)',
    url: 'https://www.tce.gob.ec/wp-content/uploads/2026/03/Codigo-Organico-de-Organizacion-Territorial-COOTAD.pdf',
  },
  coip: {
    nombre: 'Código Orgánico Integral Penal (COIP)',
    url: 'https://www.funcionjudicial.gob.ec/resources/pdf/COIP.pdf',
  },
});

const NIVELES_ALTOS = new Set(['alto', 'muy alto']);

const fmt = (n) => new Intl.NumberFormat('es-EC', { maximumFractionDigits: 0 }).format(n);
const pct = (f) => `${Math.round(f * 100)} %`;

/** "600" → 600; "No aplica", "", null → null. */
export function lotMinimo(zona) {
  const v = zona?.atributos?.lot_min_ba;
  const n = Number(String(v ?? '').replace(/\./g, '').trim());
  return Number.isFinite(n) && n > 0 && /^\d/.test(String(v).trim()) ? n : null;
}

/** Zonas que cubren al menos UMBRAL_BORDE del predio, de mayor a menor. */
export function zonasRelevantes(zonas) {
  const ordenadas = [...zonas].sort((a, b) => b.fraccion - a.fraccion);
  const relevantes = ordenadas.filter((z) => z.fraccion >= UMBRAL_BORDE);
  return relevantes.length ? relevantes : ordenadas.slice(0, 1);
}

const ref = (fuente, articulo) => ({ ...FUENTES[fuente], articulo });

/**
 * @param {object} e
 * @param {{numero:number, estado:string, parroquia:string, areaM2:number}} e.predio
 * @param {{atributos:object, fraccion:number}[]} e.zonas
 * @param {{atributos:object, fraccion:number}[]} [e.regularizacion]
 * @param {Record<string, {nombre:string, campoNivel:string, objetos:{atributos:object, fraccion:number}[]}>} [e.riesgos]
 * @param {number|null} [e.areaAnunciada] m² que anuncia el vendedor
 * @param {string} e.fecha fecha de la consulta, ya formateada
 */
export function evaluar({ predio, zonas, regularizacion = [], riesgos = {}, areaAnunciada = null, fecha }) {
  const alertas = [];
  const relevantes = zonasRelevantes(zonas);
  const principal = relevantes[0] || null;
  const minimo = lotMinimo(principal);
  const a = Number(areaAnunciada) > 0 ? Number(areaAnunciada) : null;

  if (!principal) {
    alertas.push({
      codigo: 'SIN_ZONA',
      nivel: 'medio',
      titulo: 'No encontramos la zonificación de este predio',
      texto: 'El PUGS 2024 no devolvió una zona para este predio. Saque el IRM: es el documento oficial con la zonificación.',
      base: [ref('pugs', 'art. 146')],
    });
  }

  // El lote mínimo se aplica al SUBDIVIDIR (PUGS art. 146). Por eso primero se ve si el
  // lote anunciado es el predio completo o una parte de él.
  const area = predio.areaM2 > 0 ? predio.areaM2 : null;
  const esParte = a !== null && area !== null && a < area * (1 - TOLERANCIA);
  const esMayor = a !== null && area !== null && a > area * (1 + TOLERANCIA);

  if (esParte) {
    alertas.push({
      codigo: 'PARTE_DEL_PREDIO',
      nivel: 'alto',
      titulo: 'El lote anunciado sería una parte de un predio más grande',
      texto:
        `En el catastro, el predio ${predio.numero} mide unos ${fmt(area)} m². ` +
        `El lote anunciado mide ${fmt(a)} m². Para vender una parte de un predio se necesita la autorización ` +
        'municipal de fraccionamiento. Pida la resolución que aprueba la lotización. ' +
        'Si es una casa o departamento en propiedad horizontal con escritura propia, esta alerta puede no aplicar.',
      base: [ref('cootad', 'art. 472')],
    });
    if (minimo !== null && a < minimo * (1 - TOLERANCIA)) {
      alertas.push({
        codigo: 'BAJO_MINIMO',
        nivel: 'alto',
        titulo: 'El lote anunciado es menor que el lote mínimo para dividir en esta zona',
        texto:
          `Según el PUGS 2024, consultado el ${fecha}, el lote mínimo de esta zona es ${fmt(minimo)} m². ` +
          `Un lote de ${fmt(a)} m² no alcanza ese mínimo, ni con la tolerancia del 10 %. ` +
          'Hay excepciones, como los procesos de regularización. Pida el IRM y la autorización de fraccionamiento.',
        base: [ref('pugs', 'art. 146'), ref('cootad', 'art. 472')],
      });
    } else if (minimo !== null && a < minimo) {
      alertas.push({
        codigo: 'EN_TOLERANCIA',
        nivel: 'medio',
        titulo: 'El lote anunciado está en el límite del lote mínimo',
        texto:
          `Según el PUGS 2024, consultado el ${fecha}, el lote mínimo de esta zona es ${fmt(minimo)} m². ` +
          `Un lote de ${fmt(a)} m² está dentro de la tolerancia del 10 %. Confirme las medidas con el IRM.`,
        base: [ref('pugs', 'art. 146')],
      });
    }
  } else if (esMayor) {
    alertas.push({
      codigo: 'AREA_MAYOR_QUE_PREDIO',
      nivel: 'medio',
      titulo: 'El área anunciada es mayor que la del predio',
      texto:
        `El anuncio dice ${fmt(a)} m², pero en el catastro el predio ${predio.numero} mide unos ${fmt(area)} m². ` +
        'Confirme que es el predio correcto y compare con las medidas de la escritura y del IRM.',
      base: [],
    });
  } else if (a !== null && minimo !== null && area !== null && area < minimo * (1 - TOLERANCIA)) {
    alertas.push({
      codigo: 'LOTE_EXISTENTE_BAJO_MINIMO',
      nivel: 'info',
      titulo: 'El predio es más pequeño que el lote mínimo actual',
      texto:
        `El predio mide unos ${fmt(area)} m² y el lote mínimo de la zona es ${fmt(minimo)} m² (PUGS 2024, consultado el ${fecha}). ` +
        'El lote mínimo se aplica al dividir un lote. Un lote que ya existe puede ser anterior a la norma. El IRM confirma su situación.',
      base: [ref('pugs', 'art. 146')],
    });
  }

  if (a === null) {
    alertas.push({
      codigo: 'SIN_AREA',
      nivel: 'info',
      titulo: 'Escriba el área que anuncia el vendedor',
      texto: 'Con el área en m² comparamos el lote anunciado con el lote mínimo y con el tamaño del predio.',
      base: [],
    });
  }

  if (principal && minimo === null) {
    alertas.push({
      codigo: 'SIN_LOTE_MINIMO',
      nivel: 'medio',
      titulo: 'Esta zona no tiene un lote mínimo para dividir',
      texto:
        `El PUGS 2024 marca el lote mínimo de esta zona como "${principal.atributos.lot_min_ba ?? 'sin dato'}". ` +
        'Pregunte en la Administración Zonal si el predio se puede dividir y qué se puede construir.',
      base: [ref('pugs', 'art. 146')],
    });
  }

  const minimosDistintos = new Set(relevantes.map(lotMinimo));
  if (relevantes.length > 1 && minimosDistintos.size > 1) {
    alertas.push({
      codigo: 'VARIAS_ZONAS',
      nivel: 'medio',
      titulo: 'El predio está en zonas con lotes mínimos distintos',
      texto:
        'Partes del predio: ' +
        relevantes.map((z) => `${pct(z.fraccion)} con lote mínimo ${lotMinimo(z) ? fmt(lotMinimo(z)) + ' m²' : 'no aplica'}`).join('; ') +
        '. El IRM indica qué norma aplica a cada parte.',
      base: [ref('pugs', 'art. 146')],
    });
  }

  if (principal?.atributos?.clasifica === 'SRU') {
    alertas.push({
      codigo: 'SUELO_RURAL',
      nivel: 'info',
      titulo: 'Es suelo rural',
      texto:
        'En suelo rural el PUGS fija lotes mínimos grandes para evitar la urbanización, ' +
        'por ejemplo 5.000 m² en zonas de recurso natural renovable.',
      base: [ref('pugs', 'art. 147')],
    });
  }

  const reg = regularizacion.filter((r) => r.fraccion >= UMBRAL_BORDE);
  if (reg.length) {
    alertas.push({
      codigo: 'REGULARIZACION',
      nivel: 'medio',
      titulo: 'El Municipio identificó este sector para regularización prioritaria',
      texto:
        'El PUGS 2024 incluye este predio en la capa "Declaratoria de regularización prioritaria". ' +
        'Pregunte en la Administración Zonal en qué estado está ese proceso.',
      base: [ref('pugs', 'mapa "Declaratoria de regularización prioritaria"')],
    });
  }

  for (const [clave, capa] of Object.entries(riesgos)) {
    const altos = capa.objetos.filter(
      (o) => o.fraccion >= UMBRAL_BORDE && NIVELES_ALTOS.has(String(o.atributos[capa.campoNivel] ?? '').trim().toLowerCase()),
    );
    if (!altos.length) continue;
    const fraccion = Math.min(1, altos.reduce((s, o) => s + o.fraccion, 0));
    const niveles = [...new Set(altos.map((o) => String(o.atributos[capa.campoNivel]).trim()))].join(' o ');
    alertas.push({
      codigo: `RIESGO_${clave}`,
      nivel: 'medio',
      titulo: `${capa.nombre}: nivel ${niveles.toLowerCase()}`,
      texto: `Según el PUGS 2024, el ${pct(fraccion)} del predio está en nivel ${niveles.toLowerCase()}. Pregunte qué obras de mitigación exige el Municipio.`,
      base: [ref('pugs', 'mapas de susceptibilidad y amenaza')],
    });
  }

  if (String(predio.estado ?? '').toUpperCase() === 'AFECTADO') {
    alertas.push({
      codigo: 'PREDIO_AFECTADO',
      nivel: 'medio',
      titulo: 'El catastro marca este predio como AFECTADO',
      texto: 'El IRM detalla las afectaciones del predio, como vías, ríos o quebradas. Sáquelo antes de pagar.',
      base: [],
    });
  }

  const hay = (n) => alertas.some((x) => x.nivel === n);
  const nivel = hay('alto') ? 'revisar' : hay('medio') ? 'preguntar' : 'sin-alertas';
  const titulos = {
    revisar: 'Revise antes de pagar',
    preguntar: 'Pregunte antes de pagar',
    'sin-alertas': 'Sin alertas en los datos del Municipio',
  };
  const orden = { alto: 0, medio: 1, info: 2 };
  alertas.sort((x, y) => orden[x.nivel] - orden[y.nivel]);

  return { nivel, titulo: titulos[nivel], alertas, zonas: relevantes, lotMinimo: minimo };
}
