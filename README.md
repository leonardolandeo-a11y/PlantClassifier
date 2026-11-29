# PlantClassifier

## Arrancar la demo web

Demo web autónoma: solo Docker con Compose **2.24.4 o posterior** y navegador
(Git para clonar). La primera descarga/construcción puede tardar más de dos minutos.
No necesitas Node, Java, Python, ESP32, MQTT ni archivos `.env` en el host.

```bash
git clone https://github.com/leonardolandeo-a11y/PlantClassifier.git
cd PlantClassifier
docker compose --env-file /dev/null -p plantclassifier-standalone-demo -f docker-compose.demo.yaml up -d --build --wait
# URL real: Docker asigna un puerto libre, incluso si 18080 está ocupado.
echo "http://$(docker compose --env-file /dev/null -p plantclassifier-standalone-demo -f docker-compose.demo.yaml port web 8080)"
# Logs (Ctrl+C solo deja de seguirlos)
docker compose --env-file /dev/null -p plantclassifier-standalone-demo -f docker-compose.demo.yaml logs -f
# Detener sin borrar datos
docker compose --env-file /dev/null -p plantclassifier-standalone-demo -f docker-compose.demo.yaml down
# Volver a iniciar conservando PostgreSQL
docker compose --env-file /dev/null -p plantclassifier-standalone-demo -f docker-compose.demo.yaml up -d --build --wait
```

Abre la URL impresa, pulsa **Capturar datos** y visita **Movimiento** para probar
W/A/S/D, STOP y el servo. Las lecturas son simuladas; la predicción la ejecuta Python
con el modelo incluido. El volumen `plantclassifier-standalone-demo_demo_data` conserva
los datos; no uses `down -v` si quieres mantenerlos. Consulta otra vez la URL después
de recrear contenedores: puede cambiar.

Este Compose es independiente del laboratorio: publica únicamente la web en
`127.0.0.1`. Spring, PostgreSQL y los simuladores permanecen en una red interna sin
salida hacia placas o brokers; ninguno publica puertos. Solo el proxy web conecta
esa red con el puerto del navegador. Usa valores públicos exclusivos de demo, nunca
credenciales privadas;
no interpola `.env`, `.env.lab` ni variables de transporte. No lo combines con los
Compose de hardware. Los comandos fijan el proyecto y omiten los archivos de entorno
para que incluso un `COMPOSE_PROJECT_NAME` local del laboratorio no seleccione sus
contenedores.

## Web y Expo Go por Wi-Fi

Desde la raíz, instala las dependencias con Node.js 24. El lanzador requiere
Linux con iproute2, Python 3.11+, Docker Compose 2.24.4+ y Expo Go compatible
con SDK 58. Para ESP32 por HTTP también requiere NetworkManager (`nmcli`).

```bash
npm ci
npm ci --prefix mobile

# Simuladores de sensores y movimiento
python3 scripts/start-wifi.py --simulate
python3 scripts/start-wifi.py --simulate --ollama

# ESP32 por HTTP, con las dos direcciones en .env.lab
python3 scripts/start-wifi.py
python3 scripts/start-wifi.py --ollama
```

Abre la URL **Web y API** en el navegador y escanea el QR con Expo Go desde la
misma Wi-Fi privada. Ambas interfaces usan el mismo Spring Boot, mediciones
PostgreSQL, Random Forest y catálogo FAO ECOCROP de 1 953 registros. Expo
presenta **Datos**, **Movimiento** y **FloraSort AI**, en vertical u horizontal,
con temas claro y oscuro persistentes.

El lanzador detecta la IP LAN, selecciona un puerto libre para Metro y muestra
el QR cuando Metro responde. Usa `--interface wlp2s0` (con el nombre de tu
interfaz) si hay varias IPv4 candidatas. En simulación Docker asigna el puerto
del backend. Con ESP32 se usa el `APP_PORT` efectivo de `.env.lab` (18080 si
está vacío) y se puede pedir un puerto libre con
`APP_PORT=0 python3 scripts/start-wifi.py`. Añade `--no-build` para reutilizar
las imágenes ya construidas del mismo modo y proyecto.

`--ollama` usa el puente Unix para conectar Spring a Ollama en
`127.0.0.1:11434`. Si tienes que iniciar Ollama manualmente, usa
`OLLAMA_HOST=127.0.0.1:11434 ollama serve` con el modelo
`qwen3.5:9b-q4_K_M` instalado. PostgreSQL y el puente carecen de publicación
de puertos. Si falla Ollama, siguen operativos el catálogo, la evaluación
documentada, la captura, Random Forest y el control del robot.

Ctrl+C cierra Metro y la web publicada y conserva las mediciones. La demo usa
`plantclassifier-demo-wifi_demo_data`. Para ESP32 conserva el nombre de
proyecto `plantclassifier-wifi` o el que ya usabas. Consulta la guía para
pruebas y detalles de Expo Go. [Guía móvil](mobile/README.md)

## Hardware y laboratorio (flujo independiente)

El comando sin `--simulate` conserva el flujo HTTP existente con `.env.lab` y
NetworkManager. Rechaza MQTT en vez de cambiar el transporte silenciosamente.
Para MQTT usa el procedimiento de hardware descrito abajo. Los archivos y volúmenes
del laboratorio no forman parte de la demo.

PlantClassifier permite conducir un robot con W/A/S/D y consultar qué cultivo sugiere
un modelo a partir de temperatura, humedad del aire, humedad del suelo y pH. La página se comunica con Spring Boot;
el servidor guarda las mediciones en PostgreSQL y ejecuta Python para predecir.

Hay **dos ESP32 independientes**:

- **Sensores:** DHT11 para temperatura/humedad ambiental, suelo analógico y potenciómetro para simular pH.
  El potenciómetro no mide pH químico. La interfaz y la base de datos conservan ese origen.
- **Movimiento:** recibe comandos MQTT cuando se configura ese transporte; HTTP es el rollback explícito. Por defecto solo los imprime en
  Serial Monitor; activar el TB6612FNG y el servo requiere revisar el hardware.

```mermaid
flowchart TD
    UI[Navegador: React + TypeScript + Tailwind] -->|Sesión y CSRF| API[Spring Boot / Java 21]
    MOBILE[Expo: Datos, Movimiento y FloraSort AI] -->|Cookies y CSRF| API
    API -->|MQTT configurado| BROKER[Mosquitto]
    BROKER --> SENSOR[ESP32 sensores: DHT11, suelo y potenciómetro]
    BROKER --> MOTOR[ESP32 movimiento: simulación por defecto]
    API -.->|Rollback HTTP explícito| SENSOR
    API -.->|Rollback HTTP explícito| MOTOR
    API -->|JPA y Flyway| DB[(PostgreSQL persistente)]
    API -->|Worker Python con timeout| ML[Python / Random Forest]
    MOTOR --> SERIAL[Serial Monitor / actuadores opcionales]
```

## Iniciar la aplicación con hardware

Necesitas Docker con Compose. Desde la raíz, copia `.env.example` a `.env` **solo si
no existe**, configura credenciales privadas y las dos direcciones ESP32. No uses los
valores `REPLACE_`. `DEVICE_TOKEN` necesita al menos 32 caracteres; el token debe coincidir en Spring y ambos ESP32. Puedes generar valores
independientes con `openssl rand -hex 32`.

```bash
test -f .env || cp .env.example .env
# Editar .env antes de continuar.
docker compose up -d --build --wait
```

Abre `http://127.0.0.1:18080` para el dashboard local. Para iniciar también
Expo Go, usa los comandos de Wi-Fi de arriba. El lanzador conserva el flujo
HTTP de `.env.lab` y valida que el proyecto Compose le pertenezca. Puedes
seleccionar el proyecto y archivo de un laboratorio ya configurado.

```bash
COMPOSE_PROJECT_NAME=mi-proyecto python3 scripts/start-wifi.py --env-file .env.personal
```

Para MQTT, usa el flujo local correspondiente. Si la base es anterior a Flyway,
consulta la guía de migración. [Flujo MQTT local](docs/END_TO_END_REVIEW.md#flujo-local-por-wi-fi) · [Migraciones](docs/MIGRATIONS.md)

## Simulación del laboratorio (overlay anterior)

Para un clon nuevo usa la demo autónoma del inicio: no requiere esta configuración.
Este overlay conserva la configuración y los puertos del laboratorio.

Con el mismo `.env`, este único overlay sustituye las dos placas por dos servidores
Python separados. Mantiene Spring, PostgreSQL y el modelo real:

```bash
docker compose -f docker-compose.yaml -f docker-compose.simulation.yaml up -d --build --wait
docker compose -f docker-compose.yaml -f docker-compose.simulation.yaml logs -f simulator
```

Las mediciones aparecen como simuladas por software. Para volver a las placas,
ejecuta el comando normal de arranque. USB sirve para alimentar, cargar firmware y
observar Serial; los comandos siguen viajando por Wi-Fi/HTTP.

## Cómo funciona

**Movimiento:** W/S controlan propulsión y A/D dirección; la última pulsada tiene prioridad por eje.
El frontend adquiere control si hace falta, envía un comando y espera su confirmación.
Los cambios de dirección pendientes se reducen al más reciente. Soltar todas las teclas,
perder foco o pulsar STOP envía STOP inmediatamente. Un error cancela el movimiento;
hay que soltar y volver a pulsar. R centra el MG996R incluso tras una pulsación breve; HOLD o una cancelación de seguridad lo interrumpen. A/D mantenidas junto a W/S conservan ambos ejes; soltar W/S elimina la propulsión.

**Captura:** consultar ESP32 → validar valores y origen → guardar medición → ejecutar
Python → guardar predicción → devolver resultado. Si falla ML, la medición permanece
con estado `FAILED`; si falla el último guardado, queda `PENDING` para diagnóstico.
La última medición se consulta directamente en la base de datos.

| Clase o archivo principal | Responsabilidad |
|---|---|
| `PlantClassifierApplication` | Arrancar Spring Boot |
| `SecurityConfig`, `DeviceClients` | CSRF y conexiones autenticadas con límites de tiempo |
| `SessionController` | Token CSRF vinculado a la sesión HTTP anónima |
| `MovementController`, `SensorDataController` | Recibir solicitudes HTTP válidas |
| `MovementService` | Propietario del control, secuencias, vencimiento y confirmaciones |
| `SensorDataService` | Captura, validación, persistencia y predicción |
| `MLService` | Ejecutar Python con timeout, salida limitada y limpieza de procesos |
| `DeviceResponse`, `GlobalExceptionHandler`, `SystemFailure` | Validar respuestas y comunicar errores seguros |
| `SensorData`, `SensorDataRepository` | Entidad JPA y consulta de la última medición |
| `MovementRequestDTO`, `MovementAck`, `CaptureResponse` | Contratos de comunicación sin exponer la entidad |
| `frontend/src/movement/`, `frontend/src/hooks/`, `frontend/src/components/` | Máquina de estados, hooks React y dashboard |
| `Movement.ino` y sus headers | `setup`: Wi-Fi/hardware; `handleMovement`: comando; `motorDrive`: motor; `robotStop`: STOP; `loop`: seguridad |
| `PlantClassifier.ino` y sus headers | Leer DHT/suelo/potenciómetro y servir `/capture` y `/status` |
| `predict.py`, `features.py`, `train.py` | Inferencia, orden de variables y evaluación reproducible |

## Seguridad y límites

Uso exclusivamente local y supervisado: cualquier usuario o proceso con acceso a esta
computadora puede operar el robot y capturar datos. No publiques la aplicación en la LAN
ni Internet, tampoco mediante túneles o proxies. CSRF no sustituye el control de acceso.

Se conservan CSRF, token privado del dispositivo, secuencias crecientes y sesiones
que STOP invalida. Un FORWARD retrasado no puede reactivar esa sesión. También se
conservan watchdog de 1500 ms, STOP al perder Wi-Fi, interbloqueo de inversión y límites
de comunicación. Una confirmación acredita aceptación del comando, **no movimiento físico**.
HTTP del ESP32 requiere una red aislada de confianza; no publiques sus puertos.

No se han validado físicamente el cableado, las fuentes, el recorrido del servo, la
inversión/parada del motor ni el watchdog bajo fallos reales de radio. Usa ruedas
levantadas y desconexión física de emergencia. Lee [la guía física](docs/REAL_HARDWARE_SETUP.md)
antes de conectar actuadores y [SECURITY](docs/SECURITY.md) para credenciales y despliegue.

El modelo experimental `synthetic-five-crops-v2` usa cuatro variables y recomienda únicamente frijol, tomate,
sandía, melón o lechuga. Se entrenó con 8800 de 11000 ejemplos sintéticos; `evaluation.json`
evalúa las 2200 filas reservadas. Usa 200 árboles y hojas de al menos 5 muestras.
Se abstiene fuera de los rangos de entrenamiento y conserva la lectura como `OUT_OF_DOMAIN`.
No demuestra precisión de campo ni sustituye una medición real de pH.
Consulta el [diagnóstico de suelo, probabilidades y comparación v1/v2](docs/SOIL_INFLUENCE_DIAGNOSIS.md).

Consulta [SETUP](docs/SETUP.md) para IntelliJ, firmware USB y pruebas, y
[CONTROL_PROTOCOL](docs/CONTROL_PROTOCOL.md) para el contrato HTTP y las carreras con STOP.

## Humedad del suelo

El ESP32 de sensores conserva temperatura y humedad ambiental DHT11, pH de demostración
y añade suelo analógico en GPIO35. Sin calibración devuelve `null`; las otras lecturas
se guardan normalmente. V4 añade columnas opcionales sin alterar mediciones antiguas.
El Random Forest usa **temperature, humidity, ph, soilMoisture**. Sin suelo válido la
medición se guarda, pero la recomendación queda pendiente. V6 identifica el modelo de
cada predicción nueva para distinguirla de los resultados históricos.
Consulta [calibración e investigación de datos](docs/SETUP.md#humedad-del-suelo-y-modelo).


### Dashboard React

La interfaz única vive en `frontend/` (React + TypeScript + Vite + Tailwind).
`npm ci` instala el workspace. `npm run dev` abre Vite en `http://127.0.0.1:5173`
y envía `/csrf`, `/sensors` y `/movement` al backend en `http://127.0.0.1:18080`.
Usa `PLANT_BACKEND_URL` para cambiar únicamente el proxy de desarrollo.

`npm run typecheck`, `npm run lint`, `npm test` y `npm run build` verifican el frontend.
Maven ejecuta el build en `generate-resources` y empaqueta los assets en el JAR.
Docker compila Vite en una etapa Node; producción ejecuta únicamente Spring y Python.
No se versionan los assets generados. Detalles y validación: [migración React](docs/REACT_MIGRATION.md).

## Validación y cambios locales

La demo tiene su propia [validación reproducible](docs/DEMO_VALIDATION.md), configurada
en CI con puertos ocupados, navegador real y persistencia tras recrear contenedores.
Los cambios de esta entrega siguen locales: el workflow remoto aún no está validado.

Consulta [validación integral](docs/FINAL_VALIDATION.md) para pruebas ejecutadas,
limitaciones y puesta en marcha. No se realizaron commits, push ni cargas a placas.
MQTT se inicia con el overlay documentado en [guía MQTT](docs/MQTT_MIGRATION.md).
La alternativa HTTP permanece en el Compose base.

El worker ML conserva una sola copia del modelo, admite una inferencia cada vez y
rechaza saturación sin encolar trabajo ilimitado. Un timeout mata el proceso; la
siguiente solicitud crea uno nuevo, sin repetir automáticamente la captura.
`ML_PERSISTENT=false` conserva el proceso por predicción como rollback.
El modelo y el dataset no se sustituyen. Sus datos sintéticos no validan precisión
agronómica de campo.
