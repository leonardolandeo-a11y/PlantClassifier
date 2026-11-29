import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Header } from '../src/components/layout/Header';
import { RobotSchematic } from '../src/components/movement/RobotSchematic';
import { useMovement } from '../src/hooks/useMovement';
import type { Acknowledgement, MovementRequest, Transport } from '../src/movement/controller';

const ack: Acknowledgement = {status:'OK',command:'FORWARD',steering:'LEFT',speed:150,simulated:true,sessionId:'a'.repeat(32),sequence:1,protocolVersion:2};
afterEach(() => { localStorage.clear(); delete document.documentElement.dataset.theme; vi.restoreAllMocks(); });
it('defaults to light, persists dark across remounts and works when storage is blocked', () => {
  const first = render(<Header section="Datos" />);
  expect(document.documentElement.dataset.theme).toBe('light');
  fireEvent.click(screen.getByRole('button', {name:'Activar modo oscuro'}));
  first.unmount();
  const next = render(<Header section="Datos" />);
  expect(document.documentElement.dataset.theme).toBe('dark');
  next.unmount();
  vi.spyOn(Storage.prototype,'getItem').mockImplementation(() => { throw new Error('Blocked'); });
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(() => { throw new Error('Blocked'); });
  render(<Header section="Datos" />);
  fireEvent.click(screen.getByRole('button', {name:'Activar modo oscuro'}));
  expect(document.documentElement.dataset.theme).toBe('dark');
});
it('animates only confirmed simulated propulsion, never real, stopping, error or unknown states', () => {
  const ui=render(<RobotSchematic ack={ack} state="ACTIVE" />);
  expect(screen.getByRole('img')).toHaveClass('is-moving');
  expect(screen.getByRole('img')).toHaveAccessibleName(/Izquierda/);
  ui.rerender(<RobotSchematic ack={{...ack,steering:undefined}} state="ACTIVE" />);
  expect(screen.getByRole('img')).toHaveAccessibleName(/Dirección: Sin confirmar/);
  for (const value of [{...ack,simulated:false},{...ack,command:'STOP' as const},null]) {
    ui.rerender(<RobotSchematic ack={value} state="ACTIVE" />);
    expect(screen.getByRole('img')).not.toHaveClass('is-moving');
  }
  for (const state of ['STOPPING','ERROR','ACQUIRING'] as const) {
    ui.rerender(<RobotSchematic ack={ack} state={state} />);
    expect(screen.getByRole('img')).not.toHaveClass('is-moving');
  }
});
it('late propulsion acknowledgements cannot restart the schematic after priority STOP', async () => {
  let accept!: (value:Acknowledgement) => void;
  let pendingRequest!: MovementRequest;
  const transport: Transport = {
    acquire: async () => ({sessionId:ack.sessionId,protocolVersion:2}),
    send: request => request.command === 'STOP' ? Promise.resolve({...ack,...request}) : new Promise(resolve => { accept=resolve; pendingRequest=request; }),
  };
  const hook=renderHook(() => useMovement(transport));
  await act(async () => { hook.result.current.press('w'); });
  expect(hook.result.current.acknowledgement).toBeNull();
  await act(async () => { hook.result.current.stop(); });
  expect(hook.result.current.acknowledgement?.command).toBe('STOP');
  await act(async () => { accept({...ack,...pendingRequest}); });
  expect(hook.result.current.acknowledgement?.command).toBe('STOP');
  hook.unmount();
});
