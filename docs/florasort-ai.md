# FloraSort AI — identificación y evaluación preliminar

`POST /api/crops/analyze` conserva el contrato de entrada de fase 1:
`{"cropName":"quinua","measurementId":123}`. Nombre de 2–100 caracteres,
letras Unicode y separadores simples espacio, punto, apóstrofo o guion; ID entero
positivo. La seguridad existente permite sesiones anónimas y exige cookie + CSRF;
no se añaden excepciones ni autenticación nueva.

El paquete `crops` usa el repositorio JPA existente (PostgreSQL en producción),
rechaza valores no finitos/fuera de los límites de adquisición y no recibe sensores
del cliente. No modifica mediciones, Random Forest ni actuadores. No mantiene una
transacción abierta durante inferencia.

## Catálogo y decisiones

`src/main/resources/crops/catalog.json` contiene tomate y quinua con alias y
nombres científicos, descripción breve y fuentes por rango. Quinua funciona sin
pertenecer a las cinco clases del Random Forest. Ver [evidencia y alcance](florasort-sources.md).
Los nombres conocidos se resuelven localmente; para otros, `CropIdentificationProvider`
identifica, devuelve sugerencias para errores/ambigüedades o `UNKNOWN`. Una identidad
resuelta puede recuperar la ficha por nombre científico. Una sugerencia nunca se
confirma automáticamente. Sin ficha fiable se devuelve información insuficiente.

`CropEvaluator` compara exclusivamente rangos locales verificados. Cada una de las
cuatro variables incluye valor, unidad, calidad, rango documentado (o null),
comparación, estado y explicación en español. Se distinguen `REAL`, `SIMULATED`,
`UNCALIBRATED`, `UNKNOWN` y `MISSING`. El pH de potenciómetro no se considera
calibrado. La procedencia explícita por canal prevalece sobre la marca agregada
`simulated`: el backend activa esa marca si cualquier canal es software o
potenciómetro, incluso con DHT11 físico. Sin procedencia por canal, la marca
`simulated=true` se conserva; en otro caso la calidad queda desconocida. La ausencia de humedad del suelo
no invalida la identificación.

La compatibilidad general es **parcial y preliminar**, no un porcentaje:

- `PRELIMINARY_INCOMPATIBLE`: al menos una variable real comparable fuera de los
  límites absolutos documentados. La contradicción se conserva aunque falten otras.
- `INSUFFICIENT_INFORMATION`: sin ficha o sin todas las mediciones reales necesarias
  para las referencias de esa ficha, salvo la contradicción anterior.
- `MARGINAL`: referencias evaluables, dentro de límites absolutos, alguna fuera del óptimo.
- `PRELIMINARY_COMPATIBLE`: todas las referencias evaluables dentro del óptimo.

Los extremos son inclusivos. Las barras muestran la posición numérica de cada
lectura con rango, incluidas las simuladas y sin calibrar. La aptitud preliminar
se calcula con lecturas de procedencia real. No tener referencias de humedad impide evaluar esas
variables, pero permite un resultado **parcial sobre pH y temperatura**. Siempre
se informan esta limitación y la falta de contexto temporal, cultivar y etapa.
No se confunde precipitación con humedad relativa/volumétrica ni con el porcentaje
relativo del sensor resistivo. No se recomienda riego con estas lecturas.

## Interpretación con Ollama

`CropRecommendationProvider` permite cambiar el intérprete. Ollama recibe la
evaluación determinista y selecciona/prioriza hasta tres recomendaciones en español
entre acciones respaldadas por la ficha del cultivo y las lecturas. También elige
qué hallazgo destacar. El JSON Schema restringe la selección a identificadores
permitidos y Java comprueba pertenencia, unicidad y límites. Java redacta la
explicación y las acciones con los valores evaluados y las referencias de ECOCROP.

Si la interpretación falla, `interpretation.status=UNAVAILABLE`: se conserva la
evaluación y se devuelven recomendaciones deterministas. Con catálogo local el
endpoint sigue funcionando sin Ollama. Un cultivo desconocido que requiera la
identificación remota conserva los errores de fase 1 si el proveedor no responde.

Ambas operaciones comparten el mismo semáforo, timeout, lector acotado y validador
JSON. Se rechazan duplicados, claves extra, tipos incorrectos, tokens restantes,
respuestas truncadas y cuerpos mayores de 32 KiB. No hay llamadas al arrancar,
descargas, frameworks de IA ni reintentos. JSON estructuralmente válido no demuestra
exactitud de una identidad generada: `descriptionSource` distingue
`LOCAL_DOCUMENTED_CATALOG` y `AI_GENERATED_UNVERIFIED`.

Variables: `OLLAMA_ENABLED=false`, `OLLAMA_URL=http://127.0.0.1:11434` (origen),
`OLLAMA_MODEL=qwen3.5:9b-q4_K_M`, `OLLAMA_TIMEOUT=15s` (máximo 2m),
`OLLAMA_MAX_CONCURRENCY=1` (1–8 por proceso). Docker usa 30s por defecto para carga
inicial. Cada llamada usa HTTP/1.1, `stream=false`, `think=false`, `temperature=0`,
`num_ctx=4096`, `num_predict=700` y esquema cerrado. Una petición puede usar dos
llamadas secuenciales si el nombre necesita identificación.

## Docker Linux sin romper PostgreSQL, simulación o Wi-Fi

El override anterior con `network_mode: host` se sustituyó: perdía el DNS bridge
y cambiaba puertos/bindings. El nuevo `docker-compose.ollama-linux.yaml` **solo**
añade un servicio puente interno y variables Ollama. Conserva redes, base de datos,
simuladores, MQTT y publicación Wi-Fi de la configuración sobre la que se aplica.
No se modifica `scripts/start-wifi.py`: para habilitar FloraSort en un despliegue
creado por ese script hay que incluir este override en la misma composición antes
de recrear app; el script por sí solo no habilita Ollama.

Ollama permanece en `127.0.0.1:11434`. Un proceso del usuario en el host comunica
un socket Unix privado con ese puerto. El contenedor puente, ejecutado con el UID
del usuario, monta solo ese directorio, sin puertos publicados, capacidades ni
escritura al sistema de archivos. Cambia la autoridad HTTP a `localhost:11434`
para respetar la comprobación local de Ollama; no amplía CORS. Limita conexiones
simultáneas y duración. Requiere Docker Engine Linux con UID coincidente; otros
mapeos de usuarios necesitan ajustar los permisos explícitamente.

En una terminal del host (mantener el proceso activo):

```bash
export OLLAMA_SOCKET_DIR="$XDG_RUNTIME_DIR/florasort-ollama"
mkdir -m 700 -p "$OLLAMA_SOCKET_DIR"
python3 scripts/ollama-bridge.py --socket "$OLLAMA_SOCKET_DIR/ollama.sock"
```

En otra terminal, con la misma variable:

```bash
export OLLAMA_SOCKET_DIR="$XDG_RUNTIME_DIR/florasort-ollama"
export OLLAMA_BRIDGE_UID=$(id -u) OLLAMA_BRIDGE_GID=$(id -g)
export OLLAMA_ENABLED=true
# Demo aislada, dos simuladores y PostgreSQL, sin archivos privados:
docker compose --env-file /dev/null -p florasort-demo \
  -f docker-compose.demo.yaml -f docker-compose.ollama-linux.yaml up -d --build --wait
BASE="http://$(docker compose --env-file /dev/null -p florasort-demo \
  -f docker-compose.demo.yaml -f docker-compose.ollama-linux.yaml port web 8080)"
PLANT_BASE_URL="$BASE" python3 scripts/test-florasort-demo.py
```

También se combina con el compose base y sus overrides de simulación, pasando su
configuración habitual. Nunca configurar Ollama en `0.0.0.0`, abrir 11434 en el
firewall ni publicar el puerto del puente. Comprobar con
`ss -ltn '( sport = :11434 )'`. Si se reinicia el proceso host y queda un socket
obsoleto, eliminar únicamente ese socket tras confirmar que su propietario ya
no está en ejecución. Para uso permanente ejecutar el puente como servicio del
usuario (no se instala ni altera systemd automáticamente).

## Endpoint y pruebas

Con una medición existente (`GET /sensors`) y `BASE` configurado:

```bash
COOKIE=$(mktemp)
CSRF=$(curl --fail -sS -c "$COOKIE" "$BASE/csrf")
ID=$(curl --fail -sS "$BASE/sensors" | jq -er '.id')
curl --fail-with-body -sS -b "$COOKIE" \
  -H "$(jq -r '.headerName' <<< "$CSRF"): $(jq -r '.token' <<< "$CSRF")" \
  -H 'Content-Type: application/json' \
  -d "$(jq -n --arg crop quinua --argjson id "$ID" '{cropName:$crop,measurementId:$id}')" \
  "$BASE/api/crops/analyze" | jq
rm -f "$COOKIE"

./mvnw -Dfrontend.skip=true test
OLLAMA_REAL_TEST=true ./mvnw -Dfrontend.skip=true -Dtest=OllamaLocalTest test
python3 scripts/test-start-wifi.py
python3 scripts/test-ollama-network.py
```

Las pruebas Spring usan CSRF, JPA/H2 en modo PostgreSQL y Ollama simulado. La demo
usa PostgreSQL y Ollama reales, sensores simulados, y verifica persistencia,
identificación, evaluación, recomendaciones, CSRF y rechazo de mediciones externas.
Las pruebas reales del modelo son opt-in y nunca descargan modelos. Los errores
HTTP de identificación/entrada conservan los códigos de fase 1 (400/404/422,
502 respuesta inválida, 503 deshabilitado/ocupado/no disponible, 504 timeout).

## Verificación realizada (2026-11-28)

- Maven verify con frontend omitido: 112 pruebas, 91 aprobadas, 21 omitidas por
  condiciones opt-in (PostgreSQL de migraciones, MQTT, latencia y Ollama real).
- Ollama real ejecutado aparte: dos pruebas, diez casos de identificación e
  interpretación, todos aprobados con qwen3.5:9b-q4_K_M.
- Wi-Fi: 14 pruebas aprobadas. Red: las cuatro combinaciones base, simulación,
  MQTT y demo conservan rutas, bindings, dependencias y configuración previa.
- Demo temporal florasort-phase2: imagen inicial construida con el Dockerfile;
  actualizaciones del backend probadas con el JAR producido por Maven verify sobre
  ese mismo runtime. Endpoint real con PostgreSQL, ambos simuladores y Ollama:
  aprobado en fase 1, fase 2 y con el puente detenido. La interrupción del puente
  no detuvo capturas ni evaluación local. CSRF y entrada inválida rechazadas.
- Sensores físicos no utilizados: la demo distingue explícitamente sus lecturas
  simuladas. Compatibilidad e incompatibilidad se prueban con fixtures controlados.
- Los despliegues Wi-Fi/laboratorio existentes conservaron HTTP 200 en /sensors;
  no fueron recreados. Ollama continuó ligado exclusivamente a 127.0.0.1:11434.

## Fase final: dashboard y demo integrada

Arranque único desde la raíz (abre el navegador y mantiene el puente activo):

```bash
python3 scripts/start-florasort-demo.py
```

Requiere Docker Compose, Python 3.11+ y el modelo instalado qwen3.5:9b-q4_K_M
servido por Ollama en loopback. No descarga modelos. Proyecto aislado
florasort-ai-demo, puerto web dinámico en loopback, PostgreSQL y simuladores en
su red habitual. Ctrl+C detiene solo esta demo y conserva su volumen. El script
verifica el modelo, utiliza el puente existente y evita ejecuciones simultáneas.

La nueva sección FloraSort AI utiliza la última medición persistida; permite una
nueva captura, nombres libres y confirmación de sugerencias. Cambiar de nombre,
medición o estado de captura cancela la petición e invalida resultados anteriores.
La falta de Ollama distingue identificación remota fallida y evaluación local con
recomendaciones de respaldo. No se añaden controles de actuadores ni telemetría.

El catálogo ahora contiene 1953 registros importados de una copia ECOCROP fijada
por revisión y SHA-256. Procedencia, licencia declarada OGL v3, unidades,
transformaciones y exclusiones: data/ecocrop/NOTICE.md e import-report.json.
No se incorpora todo nombre del dataset ni se imputan intervalos incompletos.
Los alias compartidos exigen elegir especie; la falta de datos sigue produciendo
información insuficiente. Las descripciones nuevas son registrales, no generadas.

Verificación final de interfaz: 152 pruebas frontend aprobadas; typecheck, lint
 y build correctos. Docker ejecutó 112 pruebas Java (91 aprobadas, 21 opt-in
omitidas); la corrección de abreviaturas científicas pasó otras 9 pruebas del
proveedor. Chrome real verificó tomate, quinua, papa (con selección de especie),
zanahoria y fresa, sugerencias por error ortográfico, nombre desconocido,
entrada inválida, invalidación al editar/capturar, desconexión real del puente,
y 1440/768/390 px en temas claro/oscuro, sin desbordamiento horizontal.
Zanahoria fue identificada como Daucus carota subsp. sativus: al no existir ficha
exacta local, no se le aplican automáticamente los requisitos de Daucus carota
silvestre. Devuelve información insuficiente sin inventar referencias.
