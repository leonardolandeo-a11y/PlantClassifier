import { modelRange } from '../../utils/sensorPresentation';
import { Icon, type IconName } from '../layout/Icon';
export function SensorCard({id, title, value, unit, source, icon, number, range}: {
  id: string; title: string; value: string; unit?: string; source: string; icon: IconName;
  number: number | null | undefined; range: readonly [number, number];
}) {
  const { valid, outside, position } = modelRange(number, range);
  return <article className={`sensor-card ${outside ? 'out-of-range' : ''}`}>
    <div className="sensor-heading"><span>{title}</span><Icon name={icon} /></div>
    <div className={`reading ${value.length > 10 ? 'reading-label' : ''}`}><span id={id}>{value}</span>{unit && <small>{unit}</small>}</div>
    <div className="range-track" aria-hidden="true">{valid && <span style={{left: `${position}%`}} />}</div>
    <div className="range-label"><span>{range[0]}</span><span>Rango del modelo{unit ? ` · ${unit}` : ' · %'}</span><span>{range[1]}</span></div>
    <div className={`reading-state ${outside ? 'warning' : ''}`}>{valid ? outside ? 'Fuera de rango' : 'En rango del modelo' : 'Lectura no disponible'}</div>
    <p id={id === 'soilMoisture' ? 'soilSource' : undefined}>{source}</p>
  </article>;
}
