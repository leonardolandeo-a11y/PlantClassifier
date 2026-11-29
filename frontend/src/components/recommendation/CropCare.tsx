import type { CapturePhase, SensorData } from '../../types/sensor';
import { getCropRecommendation } from './cropRecommendations';

export function CropCare({ data, phase }: { data: SensorData | null; phase: CapturePhase }) {
  const crop = getCropRecommendation(data, phase);
  if (!crop) return null;

  return <section className="crop-care" aria-label={`Cuidados de ${crop.name}`}>
    <h4>Cómo cultivar y cuidar</h4>
    <p>{crop.summary}</p>
    <dl className="crop-care-grid">
      {[
        ['Riego', crop.watering],
        ['Iluminación', crop.light],
        ['Suelo', crop.soil],
        ['Cuidados principales', crop.care],
      ].map(([label, tip]) => <div key={label}><dt>{label}</dt><dd>{tip}</dd></div>)}
    </dl>
    <p className="crop-care-note">Guía general: adapta los cuidados a la variedad, al clima y al suelo de tu zona. Esta sugerencia no garantiza la idoneidad del cultivo.</p>
  </section>;
}
