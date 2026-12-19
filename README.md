# Ojo al Lote

¿Le quieren vender un lote en Quito? Antes de pagar, compare lo que anuncian con lo que dice el Municipio.

Escriba el número de predio (o toque el lote en el mapa) y el área que le ofrecen. La herramienta consulta en vivo los datos públicos del Municipio de Quito y responde con un semáforo:

- si el lote anunciado sería una **parte de un predio más grande**, lo que necesita autorización de fraccionamiento;
- si es **menor que el lote mínimo** de la zona según el PUGS 2024, con la tolerancia del 10 %;
- si el predio está en zonas de **riesgo** (movimientos en masa, inundaciones, subsidencias, flujos volcánicos) o de **regularización prioritaria**;
- qué **documentos pedir** antes de pagar: IRM, autorización de fraccionamiento y certificado de gravámenes.

Es orientativa. No reemplaza al IRM, a la Administración Zonal ni a un abogado.

## Privacidad

- El sitio es estático. No tiene servidor, base de datos, cookies ni analítica.
- El navegador consulta directo al Municipio. Nosotros no vemos ni guardamos esas consultas.
- Solo se piden campos que no identifican a personas. Nunca se consulta el nombre ni la cédula del dueño.
- `tests/privacidad.test.js` falla si alguien agrega un campo o una capa con datos personales.

Detalle en [docs/marco-legal.md](docs/marco-legal.md) y en `sitio/privacidad.html`.

## Uso local

Necesita Node 20 o más y Python 3 (solo para servir los archivos).

```bash
npm test               # pruebas de reglas, geometría y privacidad
npm run verificar      # flujo completo contra el servidor real, con predios al azar
npm run servir         # abra http://localhost:8777
```

No hay dependencias que instalar. Leaflet 1.9.4 está incluido en `sitio/vendor/leaflet` (licencia BSD-2) para no cargar nada desde un CDN.

## Estructura

| Ruta | Qué hace |
|---|---|
| `sitio/js/consultas.js` | Consultas al Municipio y lista blanca de campos. |
| `sitio/js/geometria.js` | Área geodésica y fracción del predio en cada zona. |
| `sitio/js/reglas.js` | Reglas del semáforo, con su base legal. |
| `sitio/js/analisis.js` | Flujo completo; lo usan la página y la verificación. |
| `sitio/js/app.js` | Interfaz y mapa. |
| `docs/` | Marco legal, metodología y reglas de redacción. |

## Fuentes

Plan de Uso y Gestión del Suelo 2024 (Ordenanza PMDOT-PUGS 003-2024) y catastro de predios de febrero de 2026, del Municipio del Distrito Metropolitano de Quito, consultados en `geoquito.quito.gob.ec`. Mapa base de © OpenStreetMap.

## Licencia

[MIT](LICENSE).
