# Metodología

## Fuentes

Todas son servicios ArcGIS públicos del Municipio de Quito en `https://geoquito.quito.gob.ec/server/rest/services`. El navegador de la persona los consulta en vivo. El sitio no copia ni guarda los datos.

| Dato | Servicio y capa | Campos que se piden |
|---|---|---|
| Predio y su forma | `Hosted/predios_2026_feb`, capa 5 (1.011.832 predios) | `predio`, `estado`, `parroquia`, geometría |
| Lote mínimo y zonificación | `plan_de_uso_y_gestion_del_suelo_2024`, capa 60 | `clasifica`, `subclasif`, `leyenda`, `lot_min_ba`, `cod_edi_ba`, `pisos_ba`, `cos_pb_ba` |
| Regularización prioritaria | misma, capa 90 | `OBJECTID` (solo si toca el predio; el nombre del sector no se pide) |
| Movimientos en masa | misma, capa 18 | `nvl_dazmm` |
| Inundaciones | misma, capa 19 | `nvl_dazin` |
| Subsidencias | misma, capa 20 | `susc_rel` |
| Flujos volcánicos | misma, capa 22 | `nvl_dazvo` |

La lista de campos está en `sitio/js/consultas.js`. Ninguno es un dato personal.

## Pasos

1. Se busca el predio por número o por el punto que la persona toca en el mapa.
2. Se calcula el área del predio a partir de su forma en el catastro (fórmula geodésica, la misma de turf.js).
3. Se piden las zonas del PUGS que tocan el predio.
4. Se estima qué fracción del predio cae en cada zona. Para eso se ponen puntos en una malla dentro del predio y se cuentan los que caen en cada zona. Las zonas que cubren menos del 5 % se descartan: son bordes de polígonos, no zonas reales.
5. Se aplican las reglas de `sitio/js/reglas.js`.

## Reglas

| Código | Nivel | Cuándo |
|---|---|---|
| `PARTE_DEL_PREDIO` | Revise | El lote anunciado es menor que el 90 % del predio: sería una parte, y venderla necesita autorización de fraccionamiento. |
| `BAJO_MINIMO` | Revise | Además, el lote anunciado es menor que el 90 % del lote mínimo (tolerancia del art. 146). |
| `EN_TOLERANCIA` | Pregunte | El lote anunciado es una parte del predio y está entre el 90 % y el 100 % del lote mínimo. |
| `AREA_MAYOR_QUE_PREDIO` | Pregunte | El anuncio dice más del 110 % del área del predio. |
| `VARIAS_ZONAS` | Pregunte | El predio está en dos o más zonas con lotes mínimos distintos. |
| `SIN_LOTE_MINIMO` | Pregunte | La zona dice "No aplica" en lote mínimo. |
| `REGULARIZACION` | Pregunte | El predio está en la capa de regularización prioritaria. |
| `RIESGO_*` | Pregunte | El 5 % o más del predio está en nivel alto o muy alto de un riesgo. |
| `PREDIO_AFECTADO` | Pregunte | El catastro marca el predio como AFECTADO. |
| `LOTE_EXISTENTE_BAJO_MINIMO` | Dato | El lote anunciado es todo el predio y el predio es menor que el lote mínimo. Puede ser anterior a la norma. |
| `SUELO_RURAL` | Dato | La zona es suelo rural. |

El semáforo toma el nivel más alto: "Revise antes de pagar", "Pregunte antes de pagar" o "Sin alertas en los datos del Municipio".

## Verificación

- `npm test`: 27 pruebas de reglas, geometría y privacidad.
- `npm run verificar`: corre el flujo completo sobre predios al azar del catastro real. El 25-nov-2026, con 15 predios (semilla 4242), todos respondieron en 1,3 a 2,2 segundos y el área calculada difirió menos del 2 % del área que calcula el propio servidor.

## Límites

1. **El IRM manda.** El PUGS en el mapa puede diferir del IRM de un predio, por ejemplo por actualizaciones o por normas específicas. Falta contrastar una muestra de predios con su IRM oficial; el IRM tiene captcha y se saca a mano.
2. **No hay capa pública de lotizaciones aprobadas.** La herramienta no puede saber si un fraccionamiento tiene autorización. Por eso pide el documento.
3. **Propiedad horizontal.** Una casa o departamento en condominio puede ser una parte de un predio más grande con escritura propia. La alerta `PARTE_DEL_PREDIO` lo advierte.
4. **El catastro es de febrero de 2026.** Divisiones posteriores no aparecen.
5. **Ubicación.** Si el vendedor no da el número de predio, la persona debe tocar el lote correcto en el mapa.
