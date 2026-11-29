import { RobotSchematic } from './RobotSchematic';
import { useMovement } from '../../hooks/useMovement';
import { useKeyboardMovement } from '../../hooks/useKeyboardMovement';
import { DirectionButton } from './DirectionButton';
import { MovementStatus } from './MovementStatus';
import { movementError } from '../../movement/presentation';

const directions = [['w','Adelante','↑'], ['a','Izquierda','←'], ['s','Atrás','↓'], ['d','Derecha','→']];

export function MovementPanel() {
  const movement = useMovement();
  useKeyboardMovement(movement.press, movement.release, movement.stop);
  const error = movementError(movement.state, movement.message);
  const timing = movement.diagnostics;
  return <section className="panel movement" aria-label="Control del robot">
    <div className="movement-controls">
      <div className="control-heading">
        <h2>Control del carro</h2>
        <MovementStatus state={movement.state} ack={movement.acknowledgement} />
      </div>
      <div className="direction-pad">
        {directions.map(([letter, label, arrow]) => <DirectionButton key={letter} {...{letter, label, arrow}}
          active={movement.pressed.includes(letter)} press={movement.press} release={movement.release} />)}
        <button id="StopMovement" className="stop" onClick={movement.stop}>■ STOP · Detener</button>
      </div>
    </div>
    <div className="control-details movement-info">
      {error && <p className="control-error" role="alert">{error}</p>}
      <RobotSchematic ack={movement.acknowledgement} state={movement.state} />
      <p className="safety-note">Combina W/S con A/D. Suelta para detener el motor o centrar la dirección. ESC y pérdida de foco detienen el control.</p>
      {timing && <details>
        <summary>Diagnóstico de comunicación</summary>
        <p>Sesión: {Math.round(timing.acquisitionMs)} ms · Movimiento: {Math.round(timing.movementMs)} ms · STOP: {Math.round(timing.stopMs)} ms · Intervalo entre envíos: {Math.round(timing.heartbeatGapMs)} ms (máximo {Math.round(timing.maxHeartbeatGapMs)} ms) · Fallos: {timing.failures}</p>
        <p>Duraciones HTTP. La velocidad física y el estado de STOP se verifican por separado.</p>
      </details>}
    </div>
  </section>;
}
