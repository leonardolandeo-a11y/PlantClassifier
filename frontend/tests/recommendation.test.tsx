import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecommendationPanel } from '../src/components/recommendation/RecommendationPanel';
import { DashboardPage } from '../src/pages/DashboardPage';
import { sensorsApi } from '../src/api/sensorsApi';
import { httpClient } from '../src/api/httpClient';
import type { SensorData } from '../src/types/sensor';

const reading: SensorData = {
  id: 1, temperature: 25, humidity: 60, ph: 6.5, soilMoisture: 45,
  capturedAt: null, simulated: true, prediction: 'melón',
  predictionStatus: 'SUCCEEDED', predictionError: null, predictionModel: 'synthetic-five-crops-v2',
};
const careRegion = () => screen.queryByRole('region', { name: /^Cuidados de / });

describe('crop care recommendations', () => {
  it.each([
    ['frijol', 'Frijol', /tutores si es trepador/],
    ['tomate', 'Tomate', /Sujeta los tallos/],
    ['sandía', 'Sandía', /Evita pisar las guías/],
    ['melón', 'Melón', /acolchado limpio/],
    ['lechuga', 'Lechuga', /Cosecha antes/],
  ])('shows specific guidance for %s', (prediction, name, care) => {
    render(<RecommendationPanel data={{ ...reading, prediction }} phase="ready" />);
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    const card = within(screen.getByRole('region', { name: `Cuidados de ${name}` }));
    for (const label of ['Riego', 'Iluminación', 'Suelo', 'Cuidados principales']) {
      expect(card.getByText(label).nextElementSibling?.textContent?.length).toBeGreaterThan(30);
    }
    expect(card.getByText(care)).toBeInTheDocument();
    expect(card.getByText(/no garantiza la idoneidad/)).toBeInTheDocument();
    expect(screen.getByText(/Entrenado con datos sintéticos/)).toBeInTheDocument();
  });

  it.each(['OUT_OF_DOMAIN', 'PENDING', 'FAILED', 'UNKNOWN'])('hides care for status %s despite a previous label', predictionStatus => {
    const view = render(<RecommendationPanel data={reading} phase="ready" />);
    expect(careRegion()).toBeInTheDocument();
    view.rerender(<RecommendationPanel data={{ ...reading, predictionStatus }} phase="ready" />);
    expect(careRegion()).not.toBeInTheDocument();
  });

  it.each([null, '', 'papa', 'constructor', '__proto__', 'Tomate', 'melon'])('rejects invalid label %s', prediction => {
    render(<RecommendationPanel data={{ ...reading, prediction }} phase="ready" />);
    expect(careRegion()).not.toBeInTheDocument();
  });

  it.each(['synthetic-five-crops-v1', null, undefined])('preserves historical model behavior for %s', predictionModel => {
    render(<RecommendationPanel data={{ ...reading, predictionModel }} phase="ready" />);
    expect(screen.getByRole('heading', { name: 'Resultado histórico' })).toBeInTheDocument();
    expect(careRegion()).not.toBeInTheDocument();
  });

  it.each(['idle', 'loading', 'capturing', 'error'] as const)('hides previous care during %s', phase => {
    const view = render(<RecommendationPanel data={reading} phase="ready" />);
    view.rerender(<RecommendationPanel data={reading} phase={phase} />);
    expect(careRegion()).not.toBeInTheDocument();
  });

  it('shows the empty state without care', () => {
    render(<RecommendationPanel data={null} phase="ready" />);
    expect(screen.getByRole('heading', { name: 'Tu próximo cultivo' })).toBeInTheDocument();
    expect(careRegion()).not.toBeInTheDocument();
  });
});

describe('new capture in the dashboard', () => {
  beforeEach(() => {
    vi.spyOn(httpClient, 'initializeCsrf').mockResolvedValue({ headerName: 'X-CSRF-TOKEN', token: 'test' });
    vi.spyOn(sensorsApi, 'latest').mockResolvedValue(reading);
  });

  it.each(['SUCCEEDED', 'PENDING', 'OUT_OF_DOMAIN', 'FAILED', 'NETWORK_ERROR'])('clears old care while waiting and handles %s', async predictionStatus => {
    let resolve!: (value: SensorData) => void;
    let reject!: (reason: Error) => void;
    vi.spyOn(sensorsApi, 'capture').mockReturnValue(new Promise<SensorData>((res, rej) => { resolve = res; reject = rej; }));
    render(<DashboardPage />);
    await screen.findByRole('region', { name: 'Cuidados de Melón' });
    fireEvent.click(screen.getByRole('button', { name: 'Capturar datos' }));
    expect(screen.getByRole('heading', { name: 'Captura en curso' })).toBeInTheDocument();
    expect(careRegion()).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Melón' })).not.toBeInTheDocument();
    await act(async () => {
      if (predictionStatus === 'NETWORK_ERROR') reject(new Error('Offline'));
      else resolve({ ...reading, id: 2, prediction: 'tomate', predictionStatus });
    });
    if (predictionStatus === 'SUCCEEDED') {
      expect(screen.getByRole('region', { name: 'Cuidados de Tomate' })).toBeInTheDocument();
    } else {
      expect(careRegion()).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('region', { name: 'Cuidados de Melón' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Capturar datos' })).toBeEnabled();
  });
});
