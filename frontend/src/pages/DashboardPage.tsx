import { FloraSortPanel } from '../components/crops/FloraSortPanel';
import { PrototypePhoto } from '../components/layout/PrototypePhoto';
import { useState } from 'react';
import { ServoPanel } from '../components/servo/ServoPanel';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import type { Section } from '../components/navigation/Sidebar';
import { SensorGrid } from '../components/sensors/SensorGrid';
import { SensorStatus } from '../components/sensors/SensorStatus';
import { RecommendationPanel } from '../components/recommendation/RecommendationPanel';
import { MovementPanel } from '../components/movement/MovementPanel';
import { CapturePanel } from '../components/sensors/CapturePanel';
import { useSensors } from '../hooks/useSensors';
export function DashboardPage() {
  const sensors = useSensors();
  const [active, setActive] = useState<Section>('sensors');
  return <DashboardLayout active={active} onNavigate={setActive}>
    <div className={active === 'movement' ? 'page-heading movement-page-heading' : 'page-heading'}><div><div className="eyebrow">ROBÓTICA AGRÍCOLA</div><h1>{active === 'sensors' ? 'Panel de campo' : active === 'crops' ? 'FloraSort AI' : 'Control de movimiento'}</h1><p className="muted">{active === 'sensors' ? 'Captura ambiental y recomendación de cultivo.' : active === 'crops' ? 'Un cultivo. Una medición. Evidencia para decidir.' : 'Tracción, dirección y orientación de sensores.'}</p></div><span className="workspace-label">{active === 'sensors' ? 'LECTURA Y ANÁLISIS' : active === 'crops' ? 'ANÁLISIS AGRONÓMICO' : 'CARRO + SERVO'}</span></div>
    {active === 'sensors' ? <div className="view-stack">
      <div className="overview-hero"><div className="overview-content"><div className="eyebrow">FLORASORT / ESTACIÓN DE ANÁLISIS</div><h2>Del terreno a la decisión.</h2><p>Cuatro variables ambientales. Una captura para evaluar el próximo cultivo.</p><div className="mode-label">{sensors.data?.simulated === true ? 'Captura con valores simulados' : sensors.data?.simulated === false ? 'Captura de dispositivo · revisar origen por sensor' : 'Origen de captura sin confirmar'}</div><div className="section-links"><a href="#environment">Sensores</a><a href="#recommendation">Recomendaciones</a></div></div><PrototypePhoto /></div>
      <CapturePanel phase={sensors.phase} capture={sensors.capture} />
      <section id="environment" aria-label="Sensores"><div className="section-heading"><h2>Lecturas del entorno</h2><span className="subtle">Última captura · 4 variables</span></div><SensorGrid data={sensors.data} /><SensorStatus {...sensors} /></section>
      <RecommendationPanel data={sensors.data} phase={sensors.phase} />
    </div> : active === 'crops' ? <FloraSortPanel data={sensors.data} phase={sensors.phase} capture={sensors.capture} captureError={sensors.error} /> : <><div className="control-layout"><MovementPanel /><ServoPanel /></div><div className="control-intro"><div><div className="eyebrow">OPERACIÓN REMOTA</div><h2>Consola del prototipo</h2><p>La API confirma comandos; no mide desplazamiento físico. El modo se identifica en cada respuesta de movimiento.</p></div><PrototypePhoto /></div></>}
  </DashboardLayout>;
}
