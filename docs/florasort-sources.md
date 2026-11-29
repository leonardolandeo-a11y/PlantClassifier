# Catálogo agronómico inicial — evidencia revisada el 2026-11-28

Versión: `2026-11-28`. Las fichas se consultaron directamente en FAO ECOCROP.
Los datos numéricos siguientes son transcripción de `Data sheet > Ecology`,
columnas `Optimal Min/Max` y `Absolute Min/Max`; no son respuestas de Ollama.

| Cultivo / ficha | Temperatura óptima / absoluta (°C) | pH del suelo óptimo / absoluto |
| --- | --- | --- |
| Tomate, ficha 1379, bajo el sinónimo Lycopersicon esculentum | 20–27 / 7–35 | 5.5–6.8 / 5–7.5 |
| Quinua, Chenopodium quinoa, ficha 2509 | 14–18 / 2–35 | 5.5–8 / 4.5–9.5 |

Fuentes primarias:

- FAO ECOCROP, [Lycopersicon esculentum, Data sheet 1379](https://ecocrop.apps.fao.org/ecocrop/srv/en/dataSheet?id=1379): filas `Temperat. requir.` y `Soil PH`.
- FAO ECOCROP, [Chenopodium quinoa, Data sheet 2509](https://ecocrop.apps.fao.org/ecocrop/srv/en/dataSheet?id=2509): mismas filas.

Son referencias generales de especie. No especifican cultivar, etapa ni un
protocolo temporal de muestreo equivalente al dispositivo. Comparar una lectura
puntual de temperatura solo permite una señal preliminar; no demuestra aptitud
climática ni rendimiento. Los extremos absolutos de ECOCROP no son umbrales de
actuación automática ni garantías de supervivencia.

No se importan límites para humedad relativa del aire ni para el porcentaje
relativo del sensor resistivo de suelo. Precipitación anual, drenaje, humedad
volumétrica y porcentaje del sensor son magnitudes diferentes. No se convierten.

La ficha de quinua Salcedo INIA localizada en
https://inia.gob.pe/wp-content/uploads/investigacion/programa/sistProductivo/variedad/quinua/Quinua-Salcedo.pdf
no se incorporó: la descarga directa no superó la validación TLS. Tampoco sería
correcto aplicar requisitos específicos de Salcedo a una quinua sin cultivar
confirmado. No se presentan cifras de esa ficha como evidencia del catálogo.

Para ampliar: añadir una entrada al JSON local, nombres/sinónimos inequívocos,
fuente primaria consultada con URL, fecha y sección, unidad, alcance, rangos
óptimo y absoluto si están documentados. Si la fuente no ofrece uno, no inventarlo:
extender primero el contrato para esa clase de referencia. Las fuentes ausentes
o no comparables no se completan con el LLM. Las pruebas validan invariantes del
catálogo y los límites de la evaluación.

## Ampliación final

La selección inicial de dos fichas se ha ampliado a 1953 registros ECOCROP.
La instantánea original, licencia del distribuidor, SHA-256, diccionario y
registro de exclusiones se conservan en `data/ecocrop/`; véase
[NOTICE](../data/ecocrop/NOTICE.md). El evaluador y sus unidades no cambian.
