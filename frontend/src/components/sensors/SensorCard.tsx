import { Icon, type IconName } from '../layout/Icon';
export function SensorCard({id, title, value, unit, source, icon, number, range}: {
  id: string; title: string; value: string; unit?: string; source: string; icon: IconName;
  number: number | null | undefined; range: readonly [number, number];
}) {
  const valid = typeof number === 'number' && Number.isFinite(number);
  const outside = valid && (number < range[0] || number > range[1]);
  const position = valid ? Math.min(100, Math.max(0, (number - range[0]) / (range[1] - range[0]) * 100)) : 0;
  return <article className={`sensor-card ${outside ? 'out-of-range' : ''}`}>
    <div className="sensor-heading"><span>{title}</span><Icon name={icon} /></div>
    <div className={`reading ${value.length > 10 ? 'reading-label' : ''}`}><span id={id}>{value}</span>{unit && <small>{unit}</small>}</div>
    <div className="range-track" aria-hidden="true">{valid && <span style={{left: `${position}%`}} />}</div>
    <div className="range-label"><span>{range[0]}</span><span>Rango del modelo{unit ? ` · ${unit}` : ' · %'}</span><span>{range[1]}</span></div>
    <div className={`reading-state ${outside ? 'warning' : ''}`}>{valid ? outside ? 'Fuera de rango' : 'En rango del modelo' : 'Lectura no disponible'}</div>
    <p id={id === 'soilMoisture' ? 'soilSource' : undefined}>{source}</p>
  </article>;
}
