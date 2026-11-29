# ECOCROP: procedencia y reutilización

Datos originales: FAO, ECOCROP. Copia distribuida por OpenCLIM / UKCEH,
Matt James Brown y John Redhead; véase CITATION.cff y README.md conservados.
Revisión inmutable: f13577f4237604b15d85d8e43741714a2d1eb2d4.
Consultada el 2026-11-28. El README de esta revisión declara para el código y
el dataset Open Government Licence v3:
https://github.com/OpenCLIM/ecocrop/tree/f13577f4237604b15d85d8e43741714a2d1eb2d4#license-information
https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/

Se conservan atribución, copia original y diccionario de columnas. La política
general de bases FAO permite reutilización con atribución (CC BY 4.0 salvo
metadatos distintos): https://www.fao.org/contact-us/terms/db-terms-of-use/en/
No se atribuye una licencia específica de metadatos FAO no accesibles; la licencia
comprobada del distribuidor de esta instantánea es OGL v3. No hay aval de FAO ni
OpenCLIM a FloraSort AI. La FAO informa que ECOCROP se discontinuó alrededor de
2015; esta instantánea no representa una actualización agronómica de 2026:
https://www.fao.org/geospatial/data-and-tools/data-portals/ecocrop/en

SHA-256 EcoCrop_DB.csv:
4187e8846336e185c4583165211c5981855e95adfbefd897bd2bd481de48d106
Codificación Windows-1252. Temperatura de los requisitos en °C; pH adimensional.
No confundir los requisitos del CSV con las entradas meteorológicas en Kelvin
que utiliza el modelo OpenCLIM. Se contrastaron las filas 1379 y 2509 con las
fichas originales FAO ya documentadas en docs/florasort-sources.md.

Transformaciones: nombres normalizados solo para búsqueda; intervalos completos
ordenados y finitos; pH acotado a 0–14; sin imputación ni conversión de lluvia a
humedad. Nombres no admitidos, duplicados científicos y registros sin intervalos
válidos se excluyen. Importados 1953 de 2568; detalle en import-report.json.
Los nombres comunes compartidos devuelven sugerencias, nunca selección automática.
Descripciones nuevas: identificación registral y familia, sin inventar botánica.
Se conservan las dos descripciones/alias previamente revisados en curated.json;
sus números deben coincidir exactamente con el CSV o la importación falla.

Reproducir sin red: python3 scripts/import-ecocrop.py
Verificar: python3 scripts/import-ecocrop.py --check
Actualizar copia de la misma revisión: python3 scripts/import-ecocrop.py --download
No se ejecuta importación ni descarga al arrancar la aplicación.
