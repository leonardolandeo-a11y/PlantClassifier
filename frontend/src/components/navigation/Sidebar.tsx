import { Icon, type IconName } from '../layout/Icon';
export type Section = 'sensors' | 'movement' | 'crops';
export const sections: {id: Section; label: string; icon: IconName; detail: string}[] = [
  {id: 'sensors', label: 'Datos', icon: 'sensors', detail: 'Sensores y recomendaciones'},
  {id: 'crops', label: 'FloraSort AI', icon: 'leaf', detail: 'Cultivos y evidencia agronómica'},
  {id: 'movement', label: 'Movimiento', icon: 'movement', detail: 'Tracción, dirección y servo'},
];
export function Sidebar({active, onNavigate}: {active: Section; onNavigate: (section: Section) => void}) {
  return <aside className="sidebar">
    <a className="brand" href="#sensors" onClick={event => { event.preventDefault(); onNavigate('sensors'); }}><span className="brand-icon"><Icon name="robot" /></span><span>FloraSort<small>CONTROL DE CAMPO</small></span></a>
    <div className="nav-caption">ESTACIÓN DE OPERACIÓN</div>
    <nav aria-label="Secciones principales">{sections.map(section => <button key={section.id} type="button" aria-label={section.label} title={section.label} className={`nav-item ${active === section.id ? 'selected' : ''}`} aria-current={active === section.id ? 'page' : undefined} onClick={() => onNavigate(section.id)}><Icon name={section.icon} /><span>{section.label}<small>{section.detail}</small></span><span className="nav-chevron" aria-hidden="true">›</span></button>)}</nav>
    <div className="sidebar-note"><Icon name="robot" /><strong>Robótica agrícola</strong><p>Prototipo experimental de análisis ambiental y control remoto.</p><span className="badge">PlantClassifier</span></div>
  </aside>;
}
