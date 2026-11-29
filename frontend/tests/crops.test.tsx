import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FloraSortPanel } from '../src/components/crops/FloraSortPanel';
import { cropsApi } from '../src/api/cropsApi';
import { cropProblem } from '../src/api/problems';
import type { CropAnalysis } from '../src/types/crops';
import type { SensorData } from '../src/types/sensor';
const reading: SensorData = { id: 1, ph: 6, temperature: 25, humidity: 50, soilMoisture: null, capturedAt: null, simulated: true, prediction: null, predictionStatus: 'PENDING', predictionError: null };
const result: CropAnalysis = { requestedName: 'tomate', measurement: reading, identification: { status: 'IDENTIFIED', crop: { commonName: 'Tomate', scientificName: 'Solanum lycopersicum', description: 'Descripción de prueba.' }, suggestions: [] }, descriptionSource: 'LOCAL_DOCUMENTED_CATALOG', agronomy: { catalogVersion: 'test', compatibility: 'INSUFFICIENT_INFORMATION', variables: [], interpretation: { status: 'UNAVAILABLE', summary: 'Información insuficiente', recommendations: ['Verificar sensores (fao-ecocrop-1379).'] }, limitations: ['Descripción técnica interna.'], sources: [{ id: 'fao-ecocrop-1379', title: 'Ficha ECOCROP', url: 'https://example.org/crop', section: 'Requisitos', accessedOn: '2026-01-01' }] } };
const props = { data: reading, phase: 'ready' as const, capture: vi.fn(async () => {}), captureError: null };
const enter = (name: string) => fireEvent.change(screen.getByLabelText('Nombre común o científico'), { target: { value: name } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: /Analizar cultivo/ }));
describe('FloraSort AI', () => {
  it('keeps crop identity, photo and a brief reading warning without technical sections', async () => {
    vi.spyOn(cropsApi, 'analyze').mockResolvedValue({ ...result, agronomy: { ...result.agronomy, variables: [{ variable: 'ph', measuredValue: 6, unit: 'pH', quality: 'SIMULATED', documentedRange: null, comparison: 'NOT_COMPARABLE', state: 'NO_COMPARABLE_REFERENCE', explanation: 'Sin referencia.' }] } });
    const view = render(<FloraSortPanel {...props} />); enter('tomate'); submit();
    await screen.findByText('Solanum lycopersicum');
    expect(screen.getByRole('img', { name: 'Tomate' })).toHaveAttribute('src', '/images/tomate.webp');
    expect(screen.getByRole('note')).toHaveTextContent('Hay lecturas simuladas.');
    const identity = view.container.querySelector('.crop-identity')!;
    const measurement = view.container.querySelector('.crop-measurement-meta')!;
    expect(identity.compareDocumentPosition(measurement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(view.container.querySelector('details')).toBeNull();
    expect(screen.queryByText(/Limitaciones técnicas|Fuentes agronómicas|Ficha ECOCROP|Descripción técnica interna/i)).not.toBeInTheDocument();
  });
  it('shows absence of readings and prevents analysis', () => {
    render(<FloraSortPanel {...props} data={null} />);
    expect(screen.getByText('Aún no hay mediciones')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Analizar cultivo/ })).toBeDisabled();
  });
  it('omits the warning and recommendations card when neither applies', async () => {
    vi.spyOn(cropsApi, 'analyze').mockResolvedValue({ ...result, measurement: { ...reading, simulated: false }, agronomy: {
      ...result.agronomy, compatibility: 'PRELIMINARY_COMPATIBLE',
      interpretation: { status: 'GENERATED', summary: 'Lecturas dentro del óptimo.', recommendations: [] },
    } });
    render(<FloraSortPanel {...props} />); enter('tomate'); submit();
    await screen.findByText('Compatible en las variables evaluadas');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Recomendaciones' })).not.toBeInTheDocument();
  });
  it('rejects invalid names without HTTP calls', () => {
    const spy = vi.spyOn(cropsApi, 'analyze'); render(<FloraSortPanel {...props} />); enter('123'); submit();
    expect(screen.getByRole('alert')).toHaveTextContent('2 a 100'); expect(spy).not.toHaveBeenCalled();
  });
  it('renders evidence and fallback, invalidates on editing and changing measurement', async () => {
    vi.spyOn(cropsApi, 'analyze').mockResolvedValue(result);
    const view = render(<FloraSortPanel {...props} />); enter('tomate'); submit();
    expect(await screen.findByText('Solanum lycopersicum')).toBeInTheDocument();
    expect(screen.getByText('Verificar sensores.')).toBeInTheDocument();
    expect(screen.queryByText(/ollama|qwen|fao-ecocrop-1379/i)).not.toBeInTheDocument();
    enter('quinua'); expect(screen.queryByText('Solanum lycopersicum')).not.toBeInTheDocument();
    submit(); await screen.findByText('Solanum lycopersicum');
    view.rerender(<FloraSortPanel {...props} data={{ ...reading, id: 2 }} />);
    expect(screen.queryByText('Solanum lycopersicum')).not.toBeInTheDocument();
  });
  it('offers retry for an unavailable analysis with a user-facing message', async () => {
    vi.spyOn(cropsApi, 'analyze').mockRejectedValue(cropProblem(503, 'crop-unavailable'));
    render(<FloraSortPanel {...props} />); enter('trigo'); submit();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Análisis no disponible');
    expect(alert).not.toHaveTextContent(/ollama|proveedor|503/i);
    expect(screen.getByRole('button', { name: 'Reintentar análisis' })).toBeEnabled();
  });
  it('ignores late responses after input or measurement changes', async () => {
    let resolve!: (value: CropAnalysis) => void;
    const spy = vi.spyOn(cropsApi, 'analyze').mockImplementation(() => new Promise(r => { resolve = r; }));
    render(<FloraSortPanel {...props} />); enter('tomate'); submit(); enter('quinua');
    await act(async () => resolve(result));
    expect(spy.mock.calls[0][2].aborted).toBe(true);
    expect(screen.queryByText('Solanum lycopersicum')).not.toBeInTheDocument();
  });
  it('lets users confirm suggestions with scientific names', async () => {
    const spy = vi.spyOn(cropsApi, 'analyze').mockResolvedValueOnce({ ...result, identification: { status: 'NEEDS_CLARIFICATION', crop: null, suggestions: [{ commonName: 'Tomate', scientificName: 'Solanum lycopersicum' }] } }).mockResolvedValue(result);
    render(<FloraSortPanel {...props} />); enter('tomatte'); submit();
    fireEvent.click(await screen.findByRole('button', { name: /Tomate.*Solanum/ }));
    await screen.findByText('Descripción de prueba.');
    expect(spy.mock.calls[1][0]).toBe('Solanum lycopersicum');
  });
  it('shows unknown crops without presenting a verdict', async () => {
    vi.spyOn(cropsApi, 'analyze').mockResolvedValue({ ...result, identification: { status: 'UNKNOWN', crop: null, suggestions: [] } });
    render(<FloraSortPanel {...props} />); enter('xyzabcqwerty'); submit();
    expect(await screen.findByText('Cultivo no identificado')).toBeInTheDocument();
    expect(screen.queryByText('Comparación numérica')).not.toBeInTheDocument();
  });
});
