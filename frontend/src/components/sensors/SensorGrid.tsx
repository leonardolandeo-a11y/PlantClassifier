import type { SensorData } from '../../types/sensor';
import { numeric, soilValue } from '../../utils/sensors';
import { SensorCard } from './SensorCard';
// Inference bounds published in MLClassification/evaluation.json, synthetic-five-crops-v2.
// These describe the model envelope, not agronomic optimal conditions.
export function SensorGrid({data}: {data: SensorData | null}) {
 const soil = soilValue(data);
 return <div className="sensor-grid">
 <SensorCard id="temperature" title="Temperatura" value={numeric(data?.temperature)} number={data?.temperature} range={[12.02,34.99]} unit="°C" source={data?.temperatureSource === 'software' ? 'Simulador de software' : data?.temperatureSource === 'dht11' ? 'DHT11 · temperatura ambiental' : 'Origen sin confirmar'} icon="temperature" />
 <SensorCard id="humidity" title="Humedad del aire" value={numeric(data?.humidity)} number={data?.humidity} range={[25.18,78.99]} unit="%" source={data?.humiditySource === 'software' ? 'Simulador de software' : data?.humiditySource === 'dht11' ? 'DHT11 · humedad relativa' : 'Origen sin confirmar'} icon="water" />
 <SensorCard id="soilMoisture" title="Humedad del suelo" value={soil} number={soil.endsWith(' %') ? data?.soilMoisture : null} range={[20.15,90.83]} source={data?.soilMoistureSource === 'software' ? 'Simulador de software' : data?.soilStatus === 'calibrated' ? 'Sensor resistivo · escala calibrada' : 'Calibración sin confirmar'} icon="soil" />
 <SensorCard id="ph" title="pH del suelo" value={numeric(data?.ph, 2)} number={data?.ph} range={[5.5,7.5]} unit="pH" source={data?.phSource === 'software' ? 'Simulador de software' : data?.phSource === 'potentiometer' ? 'Potenciómetro · pH simulado' : data?.phSource === 'calibrated-ph-probe' ? 'Sonda pH calibrada' : 'Origen sin confirmar'} icon="ph" />
 </div>;
}
