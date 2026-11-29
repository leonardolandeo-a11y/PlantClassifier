import type { Acknowledgement, ControlState } from '../../movement/controller';
import { movementStateLabels } from '../../movement/presentation';

export function MovementStatus({state, ack}: {state: ControlState; ack: Acknowledgement | null}) {
  return <div id="movementStatus" className={`movement-status state-${state}`} role="status"
    data-state={state} data-command={ack?.command} data-steering={ack?.steering}>
    <span className="badge"><span className="status-dot" aria-hidden="true" />{movementStateLabels[state]}</span>
  </div>;
}
