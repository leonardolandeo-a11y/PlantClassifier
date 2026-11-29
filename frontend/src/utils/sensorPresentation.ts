import type { SensorData } from '../types/sensor';
import type { IconName } from './iconPaths';
import { numeric, soilValue } from './sensors';

type Reading = { id: string; title: string; value: string; number: number | null | undefined; range: readonly [number, number]; unit?: string; source: string; icon: IconName };

export function sensorReadings(data: SensorData | null): Reading[] {
  const soil = soilValue(data);
  return [
    { id: 'temperature', title: 'Temperatura', value: numeric(data?.temperature), number: data?.temperature, range: [12.02,34.99], unit: '°C', source: data?.temperatureSource === 'software' ? 'Simulador de software' : data?.temperatureSource === 'dht11' ? 'DHT11 · temperatura ambiental' : 'Origen sin confirmar', icon: 'temperature' },
    { id: 'humidity', title: 'Humedad del aire', value: numeric(data?.humidity), number: data?.humidity, range: [25.18,78.99], unit: '%', source: data?.humiditySource === 'software' ? 'Simulador de software' : data?.humiditySource === 'dht11' ? 'DHT11 · humedad relativa' : 'Origen sin confirmar', icon: 'water' },
    { id: 'soilMoisture', title: 'Humedad del suelo', value: soil, number: soil.endsWith(' %') ? data?.soilMoisture : null, range: [20.15,90.83], source: data?.soilMoistureSource === 'software' ? 'Simulador de software' : data?.soilStatus === 'calibrated' ? 'Sensor resistivo · escala calibrada' : 'Calibración sin confirmar', icon: 'soil' },
    { id: 'ph', title: 'pH del suelo', value: numeric(data?.ph, 2), number: data?.ph, range: [5.5,7.5], unit: 'pH', source: data?.phSource === 'software' ? 'Simulador de software' : data?.phSource === 'potentiometer' ? 'Potenciómetro · pH simulado' : data?.phSource === 'calibrated-ph-probe' ? 'Sonda pH calibrada' : 'Origen sin confirmar', icon: 'ph' },
  ];
}

export function modelRange(number: Reading['number'], range: Reading['range']) {
  const valid = typeof number === 'number' && Number.isFinite(number);
  const outside = valid && (number < range[0] || number > range[1]);
  const position = valid ? Math.min(100, Math.max(0, (number - range[0]) / (range[1] - range[0]) * 100)) : 0;
  return { valid, outside, position };
}
