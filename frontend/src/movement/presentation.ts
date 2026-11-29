import type { ControlState } from './controller';

export const movementStateLabels: Record<ControlState, string> = {
  IDLE: 'En espera', ACQUIRING: 'Abriendo sesión', ACTIVE: 'Control activo',
  STOPPING: 'Deteniendo', ERROR: 'Error de control',
};

export function movementError(state: ControlState, message?: string) {
  // A cleanup acknowledgement can append routine STOP confirmation to a critical failure.
  return state === 'ERROR' ? message?.split(' · Stopped — ', 1)[0] : undefined;
}
