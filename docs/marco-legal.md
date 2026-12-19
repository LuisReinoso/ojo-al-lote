# Marco legal de Ojo al Lote

> **Fecha de corte:** 25 de noviembre de 2026. **Ámbito:** Distrito Metropolitano de Quito.
>
> **Convención:** todo dato sin marca fue leído en el texto fuente enlazado. `[NO VERIFICADO]` = no confirmado en una fuente abierta. `[INFERIDO]` = interpretación propia, no está literal en la norma.
>
> **Sobre las fuentes:** casi todos los textos son compilaciones de Lexis o Ediciones Legales publicadas en sitios `gob.ec`, no el facsímil del Registro Oficial. Las reformas posteriores a la fecha que declara cada compilación están `[NO VERIFICADO]`. Este documento no es asesoría legal.

## 0. Lo que condiciona el diseño

1. **Consultar ya es tratar datos.** La LOPDP (art. 4) incluye la "consulta" y el "cotejo" en la definición de tratamiento, aunque no se guarde nada. Por eso la herramienta usa una lista blanca de campos y de servicios, sin datos personales, y nunca consulta datos del dueño. `tests/privacidad.test.js` lo comprueba en cada cambio.
2. **No se compara vendedor con dueño.** Ese cotejo sería tratamiento de datos personales y activaría el deber de informar al titular (LOPDP art. 12). Se descartó.
3. **El propio Municipio excluye el nombre del dueño** de su descarga oficial del catastro: "Por protección de datos personales no cuenta con el nombre del propietario" ([geoportal.quito.gob.ec, descargas](https://geoportal.quito.gob.ec/geoportal/descargas.php)).
4. **El lote mínimo se aplica al dividir.** El PUGS (art. 146) lo define como "el área mínima en la cual puede subdividirse un lote", con 10 % de tolerancia. Un lote existente más pequeño puede ser anterior a la norma. Por eso la alerta fuerte solo aparece cuando el lote anunciado es una parte de un predio más grande.
5. **La herramienta describe predios, no personas.** No pide ni muestra nombres de personas, vendedores, empresas ni sectores, y no usa "ilegal", "estafa", "fraude", "traficante" ni "delito". Ver la sección 5.

## 1. Protección de datos personales

**LOPDP**, RO 5.º Supl. 459, 26-may-2021. [Texto](https://www.cpccs.gob.ec/wp-content/uploads/2025/07/LEY-ORGANICA-DE-PROTECCION-DE-DATOS.pdf).
**Reglamento**, DE 904, RO Supl. 435, 13-nov-2023. [Texto](https://www.cosede.gob.ec/wp-content/uploads/2023/12/REGLAMENTO-GENERAL-A-LA-LEY-ORG%C3%81NICA-DE-PROTECCION-DE-DATOS-PERSONALES_compressed-1.pdf).

| Art. | Contenido |
|---|---|
| LOPDP 2 | Ámbito. No excluye a proyectos sin fines de lucro. |
| LOPDP 4 | Tratamiento incluye consulta, cotejo y cualquier uso. Define fuentes de acceso público. |
| LOPDP 7 núm. 7 y 36 núm. 1 | Las fuentes de acceso público son base de legitimidad. |
| Reglamento 7 núm. 4 | El nuevo uso debe ser compatible con el motivo de la publicación; estar en una fuente pública "no determina la posibilidad de realizar un tratamiento indiscriminado". |
| LOPDP 12 | Información al titular, también cuando el dato viene de una fuente pública. |
| LOPDP 42 y 48; Reglamento 31 y 53 | Evaluación de impacto y delegado de protección de datos, en los casos que fijan. |

`[INFERIDO]` Como la herramienta no consulta ni muestra datos de personas, no hay tratamiento de datos de propietarios y estas obligaciones no se activan. Los visitantes sí generan datos (dirección IP en GitHub Pages y OpenStreetMap). Eso se informa en `sitio/privacidad.html`.

`[NO VERIFICADO]` Resolución SPDP-SPD-2025-0028-R sobre categorías con delegado obligatorio: el PDF oficial no estaba disponible.

## 2. Transparencia y reutilización

**LOTAIP**, RO 2.º Supl. 245, 7-feb-2023. [Texto](https://www.rmpplayas.gob.ec/wp-content/uploads/2026/01/LOTAIP-05-01-2026.pdf).

| Art. | Contenido |
|---|---|
| 4 núm. 1 | Datos abiertos: libre uso, reutilización y redistribución. |
| 4 núm. 5 lit. b | Los datos personales son información confidencial y se rigen por la LOPDP. |
| 7 | El acceso incluye "reprocesar, reutilizar y redistribuir". |
| 24 | Los GAD publican sus planes de uso y gestión del suelo. |

**Servicios del Municipio.** El servidor `geoquito.quito.gob.ec` (ArcGIS) no declara licencia ni términos de uso (`termsOfUse`, `licenseInfo` y `copyrightText` vacíos, revisado el 24-nov-2026). Responde a consultas desde cualquier origen web (CORS abierto). `[NO VERIFICADO]` La Carta de Datos Abiertos de Quito: el enlace no respondió.

**Política nacional de datos abiertos** (Acuerdo MINTEL-MINTEL-2022-0021, [RO 116, 29-jul-2022](https://www.gobiernoelectronico.gob.ec/wp-content/uploads/2022/08/Politica-DatosAbiertos-RegOf-116-29jul2022.pdf)): obligatoria para la Administración Central; a los GAD se les recomienda (art. 3).

## 3. Suelo y fraccionamiento

**PUGS de Quito**, Ordenanza PMDOT-PUGS 003-2024. [Texto](https://habitat.quito.gob.ec/wp-content/uploads/2025/07/ORD-003-2024-PMDOT-PUGS.pdf).

| Art. | Contenido |
|---|---|
| 146 | Lote mínimo: "el área mínima en la cual puede subdividirse un lote". "Se permitirá una tolerancia del 10% del área y frente mínimo". |
| 147 | Suelo rural: recurso natural renovable 5.000 m²; residencial rural 1.000 a 5.000 m², con excepción para sectores consolidados con lote menor. |

**LOOTUGS**, RO Supl. 790, 5-jul-2016, reforma 30-ene-2024. [Texto](https://www.sot.gob.ec/wp-content/uploads/2024/11/8.-Ley-Organica-de-Ordenamiento-Territorial-Uso-y-Gestion-del-Suelo.pdf).

| Art. | Contenido |
|---|---|
| 57 | Define el fraccionamiento. |
| 113 núm. 2 | Infracción grave: "Comercializar lotes en urbanizaciones o fraccionamientos o cualquier edificación que no cuente con los respectivos permisos o autorizaciones, sin perjuicio de las responsabilidades civiles y penales del caso". |
| 114 | Sanciones. |

**COOTAD**, compilación con reforma de 23-feb-2026. [Texto](https://www.tce.gob.ec/wp-content/uploads/2026/03/Codigo-Organico-de-Organizacion-Territorial-COOTAD.pdf).

| Art. | Contenido |
|---|---|
| 470 | Quien fraccione con fines comerciales sin autorización recibe sanciones municipales. |
| 472 | Las superficies mínimas las fija el plan. "Los notarios y los registradores de la propiedad, para la suscripción e inscripción de una escritura de fraccionamiento respectivamente, exigirán la autorización del ejecutivo de este nivel de gobierno". |

**COIP**, [texto](https://www.funcionjudicial.gob.ec/resources/pdf/COIP.pdf) (fecha de la compilación `[NO VERIFICADO]`).

| Art. | Contenido |
|---|---|
| 201 | Ocupación, uso ilegal de suelo o tráfico de tierras: 5 a 7 años. "El máximo de la pena se impondrá a la persona que sin contar con las autorizaciones administrativas necesarias de fraccionamiento de un predio urbano o rural ofrezca en venta lotes o parcelas de terreno del predio y reciba del público, directa o indirectamente, dinero o cualquier otro bien de su patrimonio." |

## 4. Software libre y accesibilidad

- El Decreto Ejecutivo 1014 (2008) fue derogado por el DE 1425 (2017). `[NO VERIFICADO]` en el texto oficial.
- El Código Ingenios (COESCCI, RO Supl. 899, 9-dic-2016, [texto](https://www.produccion.gob.ec/wp-content/uploads/2022/06/Codigo-Organico-de-la-Economia-Social-de-los-Conocimientos-Creatividad-e-Innovacion.pdf)) define las tecnologías libres (art. 142) y obliga al sector público a preferirlas (arts. 145, 147 y 148). No impone obligaciones a este proyecto.
- `[INFERIDO]` El RTE INEN 288 (accesibilidad web, equivalente a WCAG 2.0) aplica al sector público. Este sitio apunta igual a WCAG 2.2 AA.

## 5. Riesgo de difamación y reglas de redacción

| Norma | Contenido |
|---|---|
| COIP 182 | Calumnia: falsa imputación de un delito, 6 meses a 2 años. |
| COIP 396 núm. 1 | Expresiones en descrédito: 15 a 30 días. |
| Código Civil 2231 | Indemnización por imputaciones injuriosas, incluido el daño moral. |

`[INFERIDO]` Decir que una inmobiliaria o una persona es "ilegal" equivale a imputarle el delito del COIP art. 201. Por eso:

1. La herramienta no acepta ni muestra nombres de personas, vendedores, empresas ni sectores. El nombre del sector de regularización no se pide, porque algunos son nombres de personas.
2. Cada alerta describe el predio y cita la fuente con la fecha de consulta.
3. Las alertas dicen qué documento pedir, no qué conducta hubo.
4. `tests/reglas.test.js` falla si una alerta usa "ilegal", "estafa", "fraude", "traficante" o "delito".

## 6. Pendiente

- Confirmar por escrito con la Secretaría de Hábitat y Ordenamiento Territorial que los servicios de `geoquito` pueden reutilizarse así.
- Leer el texto oficial de la Resolución SPDP-SPD-2025-0028-R y de la Carta de Datos Abiertos de Quito.
