import type { Acknowledgement, ControlState } from '../../movement/controller';
const labels = {FORWARD: 'Adelante', BACKWARD: 'Atrás', LEFT: 'Izquierda', RIGHT: 'Derecha', CENTER: 'Centro', STOP: 'Detenido'};
export function RobotSchematic({ack, state}: {ack: Acknowledgement | null; state: ControlState}) {
  const confirmed = ack && state !== 'ERROR' && state !== 'STOPPING';
  const moving = confirmed && state === 'ACTIVE' && ack.simulated && (ack.command === 'FORWARD' || ack.command === 'BACKWARD');
  const turn = confirmed ? ack.steering : undefined;
  const direction = turn ? labels[turn] : 'Sin confirmar';
  return <div className="robot-diagram">
    <div className="diagram-heading"><span>VISTA SUPERIOR · ESQUEMA</span><span className="badge">{ack ? ack.simulated ? 'Simulación confirmada' : 'Dispositivo real' : 'Modo sin confirmar'}</span></div>
    <svg viewBox="0 0 420 230" role="img" aria-label={`Esquema del carro. ${confirmed ? `Comando confirmado: ${labels[ack.command]}. Dirección: ${direction}.` : 'Estado sin confirmar.'}`} className={`${moving ? 'is-moving' : ''} ${ack?.command === 'BACKWARD' ? 'reverse' : ''}`}>
      <path className="diagram-guide" d="M30 62H390M30 168H390M210 16V214" />
      <g className="wheel-treads" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="5 7"><path d="M120 48V182M300 48V182" /></g>
      {[115,277].map(x => <g key={x}><rect className="robot-wheel" x={x} y="141" width="28" height="48" rx="4"/><rect className="robot-wheel" x={x} y="42" width="28" height="48" rx="4" transform={`rotate(${turn === 'LEFT' ? -24 : turn === 'RIGHT' ? 24 : 0} ${x+14} 66)`}/></g>)}
      <path className="robot-axle" d="M130 66H290M130 166H290" />
      <path className="robot-body" d="M158 34H262L276 66V188H144V66Z" />
      <path className="robot-front" d="M160 34H260L268 62H152Z" />
      <rect className="robot-deck" x="163" y="78" width="94" height="86" rx="3"/>
      <text x="210" y="114" textAnchor="middle" className="robot-wordmark">FLORASORT</text>
      <text x="210" y="136" textAnchor="middle" className="robot-submark">PROTOTIPO</text>
      <path d="M203 22l7-8 7 8" fill="none" stroke="currentColor" strokeWidth="2"/>
    </svg>
    <dl className="diagram-values"><div><dt>Comando confirmado</dt><dd>{confirmed ? labels[ack.command] : 'Sin confirmar'}</dd></div><div><dt>Dirección confirmada</dt><dd>{direction}</dd></div></dl>
    <p>{ack?.simulated ? 'Animación de comandos del simulador. Sin posición ni recorrido físico.' : 'Esquema de comandos. Sin telemetría de posición ni verificación de movimiento físico.'}</p>
  </div>;
}
