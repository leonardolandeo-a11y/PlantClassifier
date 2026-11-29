import type { CropVariable } from '../../types/crops';
import { cropRangeAxis, number as format } from '../../utils/cropPresentation';

export function RangeBar({ variable }: { variable: CropVariable }) {
  const axis = cropRangeAxis(variable);
  if (!axis) return null;
  const { r, value, position } = axis;
  return <figure className="crop-range-figure" role="img" aria-label={`Comparación numérica: valor ${format(value)} ${r.unit}; óptimo ${format(r.optimalMin)} a ${format(r.optimalMax)}; límites absolutos ${format(r.absoluteMin)} a ${format(r.absoluteMax)}. No representa aptitud real.`}>
    <div className="crop-range-track" aria-hidden="true">
      <span className="crop-range-absolute" style={{ left: `${position(r.absoluteMin)}%`, width: `${position(r.absoluteMax) - position(r.absoluteMin)}%` }} />
      <span className="crop-range-optimal" style={{ left: `${position(r.optimalMin)}%`, width: `${position(r.optimalMax) - position(r.optimalMin)}%` }} />
      {[r.absoluteMin, r.absoluteMax].map((n, i) => <span key={i} className="crop-range-limit" style={{ left: `${position(n)}%` }} />)}
      <span className="crop-range-marker" data-value={value} style={{ left: `${position(value)}%` }}><span>▼</span></span>
    </div>
    <figcaption><span><i className="range-key optimal" />Óptimo: {format(r.optimalMin)}–{format(r.optimalMax)} {r.unit}</span><span><i className="range-key absolute" />Absolutos: {format(r.absoluteMin)}–{format(r.absoluteMax)} {r.unit}</span><span className="muted">▼ Lectura · escala numérica</span></figcaption>
  </figure>;
}
