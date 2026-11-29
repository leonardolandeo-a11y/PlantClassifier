import type { CapturePhase, SensorData } from '../../types/sensor';
import { recommendation } from './recommendationStatus';
export function RecommendationStatus({data, phase}: {data: SensorData | null; phase: CapturePhase}) { const [title, description] = recommendation(data, phase); return <div id="prediction" role="status"><h3>{title}</h3><p>{description}</p></div>; }
