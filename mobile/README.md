# FloraSort en Expo Go

La app incluye Datos, Movimiento y FloraSort AI. Comparte con la web las fotos, los iconos, los contratos, el ciclo de análisis de cultivos y los controladores del carro y del servo. Usa áreas seguras, columnas adaptables y temas claro y oscuro guardados en el dispositivo.

## Web y móvil desde la misma estación

Desde la raíz del repositorio, con Node.js 24 y Expo Go SDK 58:

```bash
npm ci
npm ci --prefix mobile

python3 scripts/start-wifi.py --simulate          # Dos simuladores, con catálogo local
python3 scripts/start-wifi.py --simulate --ollama # Dos simuladores y Ollama
python3 scripts/start-wifi.py                    # ESP32 por HTTP y .env.lab
python3 scripts/start-wifi.py --ollama           # ESP32 por HTTP y Ollama
```

Elige un comando y abre la URL **Web y API**. Escanea el QR desde el teléfono en la misma Wi-Fi privada. Si hay varias interfaces candidatas, añade `--interface NOMBRE`. El lanzador selecciona el puerto de Metro, verifica el backend y desactiva la carga de archivos dotenv en Expo. `APP_PORT=0` solicita a Docker un puerto libre en modo ESP32. `--no-build` reutiliza las imágenes del modo y proyecto elegidos.

En ambos modos, `--ollama` conecta con `qwen3.5:9b-q4_K_M` a través del puente Unix y el servicio local en `127.0.0.1:11434`. El catálogo y la evaluación documentada siguen disponibles si falla el modelo. Ctrl+C cierra Metro y el backend publicado y conserva el volumen de mediciones. Consulta los requisitos de Linux, la selección del proyecto y el flujo MQTT. [README principal](../README.md#web-y-expo-go-por-wi-fi)

**Conectado** confirma que el teléfono pudo consultar `/sensors`. Si falla, abre esa ruta en el navegador del teléfono para revisar el trayecto LAN. La app verifica el enlace cada cinco segundos en primer plano y ofrece **Reintentar conexión** con el mismo origen. Conserva cookies y CSRF en las mutaciones. Tras perder la conexión, la lectura anterior queda visible y las capturas o comandos requieren una acción nueva. Un cambio de nombre, medición o conexión invalida el análisis anterior.

## Movimiento

Mantén pulsadas las flechas. Puedes combinar avance o retroceso con izquierda o derecha. El selector PWM ofrece 90, 120 y 150 sobre 255. Cambiarlo cancela las pulsaciones vigentes y exige una pulsación nueva. El esquema muestra comando, dirección y PWM confirmados, además del modo real o simulado. La API confirma comandos y el esquema del servo representa el ángulo comandado.

**STOP** cancela carro y servo. **HOLD** cancela solo el servo. Soltar el control, cancelar el toque, cambiar de orientación, iniciar un desplazamiento o perder foco cancela la orden activa. Los controladores reutilizados mantienen sesiones, secuencias, heartbeat, prioridad STOP/HOLD y watchdog. Con lector de pantalla, activar una flecha o el giro del servo envía un impulso breve de 200 ms.

## Android por USB

Con depuración USB autorizada y el backend local en `127.0.0.1:18080`:

```bash
adb reverse tcp:18080 tcp:18080
adb reverse tcp:8081 tcp:8081
EXPO_PUBLIC_API_URL=http://127.0.0.1:18080 npm start --prefix mobile -- --localhost
```

Ajusta las redirecciones si cambian los puertos. `EXPO_PUBLIC_API_URL` se incluye en el bundle y debe contener solamente el origen HTTP(S).

## Validación

```bash
npm run typecheck --prefix mobile
npm run lint --prefix mobile
npm test --prefix mobile
npm run export --prefix mobile
python3 scripts/test-start-wifi.py
python3 scripts/test-ollama-network.py
```

Vitest ejercita navegación, captura, Random Forest, FloraSort AI, cookies/CSRF, desconexión, temas y eventos táctiles con un adaptador React Native. La exportación produce bundles para Android e iOS en `mobile/dist`.

Con el lanzador en modo `--simulate`, puedes verificar en Chrome la captura, la predicción y los controles del simulador. Usa la URL **Web y API** de esa sesión.

```bash
CHROME_PATH=/usr/bin/google-chrome PLANT_BASE_URL=http://IP:PUERTO \
  DEMO_REPORT=/tmp/florasort-browser node scripts/demo-browser.mjs
```

Queda por validar en Expo Go físico el renderizado, las áreas seguras en ambos giros, el tacto múltiple, la accesibilidad, la vibración y el transporte nativo de cookies y CSRF por Wi-Fi o USB. Los actuadores quedan pendientes de una prueba física supervisada.
