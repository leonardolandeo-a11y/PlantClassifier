import type { CapturePhase } from '../../types/sensor';
export function CapturePanel({phase, capture}: {phase: CapturePhase; capture: () => Promise<void>}) {
  return <section className="capture-panel" aria-label="Captura de datos" aria-busy={phase === 'capturing'}><div><div className="eyebrow">ADQUISICIÓN DE DATOS</div><h2>Captura del entorno</h2><p>Lee los sensores y actualiza la recomendación de cultivo.</p></div><button id="CaptureData" className="capture" disabled={phase === 'capturing'} onClick={() => void capture()}>{phase === 'capturing' ? 'Capturando…' : 'Capturar datos'}</button></section>;
}
