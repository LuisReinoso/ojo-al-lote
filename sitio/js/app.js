// Interfaz de Ojo al Lote. Toda la lógica vive en analisis.js y reglas.js.
import { analizar } from './analisis.js';
import { numeroDePredio } from './consultas.js';
import { lotMinimo } from './reglas.js';

/* global L */
const $ = (id) => document.getElementById(id);
const form = $('formulario');
const campoPredio = $('predio');
const campoArea = $('area');
const boton = $('revisar');
const error = $('error');
const estado = $('estado');
const salida = $('resultado');
const textoPunto = $('punto-elegido');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => new Intl.NumberFormat('es-EC', { maximumFractionDigits: 0 }).format(n);
const pct = (f) => `${Math.round(f * 100)} %`;

// --- Mapa -------------------------------------------------------------------
const mapa = L.map('mapa', { scrollWheelZoom: false }).setView([-0.19, -78.48], 11);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(mapa);
let capaPredio = null;
let punto = null;

mapa.on('click', (e) => {
  punto = { lat: e.latlng.lat, lon: e.latlng.lng };
  campoPredio.value = '';
  textoPunto.textContent = `Punto elegido: ${punto.lat.toFixed(5)}, ${punto.lon.toFixed(5)}.`;
  revisar();
});

function dibujarPredio(anillos) {
  if (capaPredio) capaPredio.remove();
  capaPredio = L.polygon(anillos.map((a) => a.map(([x, y]) => [y, x])), { color: '#eb6834', weight: 3, fillOpacity: 0.15 }).addTo(mapa);
  mapa.fitBounds(capaPredio.getBounds(), { maxZoom: 18, padding: [20, 20] });
}

// --- Formulario --------------------------------------------------------------
function leerArea() {
  const t = campoArea.value.trim().replace(/\s/g, '');
  if (!t) return { valor: null };
  // Acepta "1.200", "1200", "1200,5" y "1200.5".
  const normal = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.');
  const n = Number(normal);
  if (!Number.isFinite(n) || n <= 0) return { error: 'Escriba el área solo con números, por ejemplo 200.' };
  return { valor: n };
}

let consultaActual = null;

async function revisar() {
  error.textContent = '';
  const area = leerArea();
  if (area.error) { error.textContent = area.error; campoArea.focus(); return; }

  let buscar;
  if (campoPredio.value.trim()) {
    const n = numeroDePredio(campoPredio.value);
    if (n === null) { error.textContent = 'Escriba solo los dígitos del número de predio.'; campoPredio.focus(); return; }
    buscar = { numero: n };
  } else if (punto) {
    buscar = { punto };
  } else {
    error.textContent = 'Escriba el número de predio o toque el lote en el mapa.';
    campoPredio.focus();
    return;
  }

  consultaActual?.abort();
  const control = new AbortController();
  consultaActual = control;
  boton.disabled = true;
  salida.hidden = true;

  const mensajes = {
    predio: 'Buscando el predio en el catastro del Municipio…',
    zonificacion: 'Revisando la zonificación del PUGS 2024…',
    riesgos: 'Revisando riesgos. Puede tardar unos segundos…',
  };
  try {
    const r = await analizar(buscar, {
      areaAnunciada: area.valor,
      signal: control.signal,
      alProgresar: (etapa, datos) => {
        if (mensajes[etapa]) estado.textContent = mensajes[etapa];
        if (etapa === 'predio-listo') dibujarPredio(datos.predio.anillos);
      },
    });
    if (control !== consultaActual) return;
    estado.textContent = '';
    if (!r.encontrado) {
      error.textContent = buscar.numero
        ? 'No encontramos ese número de predio en el catastro de febrero de 2026. Revise el número.'
        : 'No hay un predio del catastro en ese punto. Acerque el mapa y toque dentro del lote.';
      return;
    }
    mostrar(r, area.valor);
  } catch (e) {
    if (e.name === 'AbortError') return;
    estado.textContent = '';
    error.textContent = `No pudimos consultar al Municipio. ${e.message} Intente de nuevo en unos minutos.`;
  } finally {
    if (control === consultaActual) boton.disabled = false;
  }
}

form.addEventListener('submit', (e) => { e.preventDefault(); punto = campoPredio.value.trim() ? null : punto; revisar(); });

// --- Resultado ---------------------------------------------------------------
const ICONOS = { revisar: '✕', preguntar: '?', 'sin-alertas': '✓' };
const ETIQUETAS = { alto: 'Revise', medio: 'Pregunte', info: 'Dato' };

function mostrar(r, areaAnunciada) {
  const { predio, resultado, fecha } = r;
  const z = resultado.zonas[0]?.atributos || {};
  const clasificacion = { SU: 'Urbano', SRU: 'Rural' }[z.clasifica] || z.clasifica;

  const alertas = resultado.alertas.map((a) => `
    <li class="alerta ${a.nivel}">
      <span class="etiqueta">${ETIQUETAS[a.nivel]}</span>
      <h3>${esc(a.titulo)}</h3>
      <p>${esc(a.texto)}</p>
      ${a.base.length ? `<p class="base">Base: ${a.base.map((b) => `<a href="${esc(b.url)}">${esc(b.nombre)}</a>, ${esc(b.articulo)}`).join(' · ')}</p>` : ''}
    </li>`).join('');

  const filasZonas = resultado.zonas.length > 1
    ? `<tr><th>Zonas en el predio</th><td>${resultado.zonas.map((x) => `${pct(x.fraccion)}: lote mínimo ${lotMinimo(x) ? fmt(lotMinimo(x)) + ' m²' : esc(x.atributos.lot_min_ba)}`).join('<br>')}</td></tr>`
    : '';

  const riesgos = Object.values(r.riesgos).map((c) => {
    const niveles = c.objetos.filter((o) => o.fraccion >= 0.05)
      .map((o) => `${esc(o.atributos[c.campoNivel])} (${pct(o.fraccion)})`);
    return `<tr><th>${esc(c.nombre)}</th><td>${niveles.length ? niveles.join(', ') : 'Sin zona marcada'}</td></tr>`;
  }).join('');
  const fallidos = r.riesgosFallidos.length
    ? `<p class="muted">No se pudo consultar: ${r.riesgosFallidos.map(esc).join(', ')}. Revise esos datos en el IRM.</p>` : '';

  salida.innerHTML = `
    <div class="semaforo ${resultado.nivel}" tabindex="-1" id="semaforo">
      <h2><span aria-hidden="true">${ICONOS[resultado.nivel]}</span> ${esc(resultado.titulo)}</h2>
      <p>Predio ${esc(predio.numero)}, parroquia ${esc(predio.parroquia)}.${areaAnunciada ? ` Lote anunciado: ${fmt(areaAnunciada)} m².` : ''}</p>
      <p class="muted">Datos del Municipio consultados el ${esc(fecha)}. Resultado orientativo: no reemplaza al IRM, a la Administración Zonal ni a un abogado, y no juzga a ninguna persona.${resultado.nivel === 'sin-alertas' ? ' Esto no es una garantía: confirme con el IRM.' : ''}</p>
    </div>
    ${alertas ? `<ul class="alertas">${alertas}</ul>` : ''}
    <h2>Datos del predio</h2>
    <table>
      <tr><th>Número de predio</th><td>${esc(predio.numero)}</td></tr>
      <tr><th>Estado en el catastro</th><td>${esc(predio.estado)}</td></tr>
      <tr><th>Área según el plano del catastro</th><td>unos ${fmt(predio.areaM2)} m²</td></tr>
      <tr><th>Suelo</th><td>${esc(clasificacion)}${z.subclasif ? `, ${esc(z.subclasif)}` : ''}</td></tr>
      <tr><th>Uso</th><td>${esc(z.leyenda || 'Sin dato')}</td></tr>
      <tr><th>Lote mínimo para dividir</th><td>${resultado.lotMinimo ? `${fmt(resultado.lotMinimo)} m² (tolerancia del 10 %)` : esc(z.lot_min_ba || 'Sin dato')}</td></tr>
      ${filasZonas}
      <tr><th>Código de edificabilidad</th><td>${esc(z.cod_edi_ba || 'Sin dato')}${z.pisos_ba ? `, ${esc(z.pisos_ba)} pisos` : ''}${z.cos_pb_ba ? `, ${esc(z.cos_pb_ba)} % de ocupación en planta baja` : ''}</td></tr>
    </table>
    <h2>Riesgos según el PUGS 2024</h2>
    <table>${riesgos}</table>
    ${fallidos}
    <p><a href="https://pam.quito.gob.ec/mdmq_web_irm/irm/buscarPredio.jsf">Saque el IRM oficial del predio ${esc(predio.numero)}</a> para confirmar estos datos.</p>`;
  salida.hidden = false;
  $('semaforo').focus();
}
