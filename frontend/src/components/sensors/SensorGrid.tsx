import type { SensorData } from '../../types/sensor';
import { sensorReadings } from '../../utils/sensorPresentation';
import { SensorCard } from './SensorCard';

export function SensorGrid({data}: {data: SensorData | null}) {
  return <div className="sensor-grid">{sensorReadings(data).map(reading => <SensorCard key={reading.id} {...reading} />)}</div>;
}
