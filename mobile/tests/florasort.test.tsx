import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import App from '../App';
import type { CropAnalysis } from '../../frontend/src/types/crops';
import type { SensorData } from '../../frontend/src/types/sensor';

const reading: SensorData = {
  id: 41, capturedAt: '2026-11-28T19:05:00Z', temperature: 24, humidity: 48, ph: 6.5, soilMoisture: null,
  simulated: false, soilStatus: 'calibration-pending', phSource: 'potentiometer', temperatureSource: 'dht11',
  humiditySource: 'dht11', prediction: 'tomate', predictionStatus: 'SUCCEEDED', predictionError: null, predictionModel: 'synthetic-five-crops-v2',
};
const identified: CropAnalysis = {
  requestedName: 'tomate', measurement: reading, descriptionSource: 'LOCAL_DOCUMENTED_CATALOG',
  identification: {status:'IDENTIFIED', crop:{commonName:'Tomate', scientificName:'Solanum lycopersicum', description:'Ficha documentada.'}, suggestions:[]},
  agronomy: {
    catalogVersion:'FAO-ECOCROP', compatibility:'INSUFFICIENT_INFORMATION',
    variables:[
      {variable:'ph', measuredValue:6.5, unit:'pH', quality:'UNCALIBRATED', comparison:'WITHIN_OPTIMAL', state:'UNCALIBRATED', explanation:'pH sin calibrar.',
        documentedRange:{absoluteMin:5, absoluteMax:8, optimalMin:6, optimalMax:7, unit:'pH', scope:'Suelo de cultivo', sourceId:'ecocrop'}},
      {variable:'soilMoisture', measuredValue:null, unit:'%', quality:'MISSING', comparison:'NOT_COMPARABLE', state:'MISSING', explanation:'Lectura pendiente.', documentedRange:null},
    ],
    interpretation:{status:'UNAVAILABLE', summary:'Información insuficiente.', recommendations:['Calibrar el sensor de pH (ecocrop).']},
    limitations:['Las lecturas puntuales no describen un ciclo de cultivo.'],
    sources:[{id:'ecocrop',title:'Ficha ECOCROP',url:'https://example.org/catalog',section:'pH',accessedOn:'2026-11-01'}],
  },
};
const clarification: CropAnalysis = {...identified, identification:{status:'NEEDS_CLARIFICATION', crop:null, suggestions:[{commonName:'Tomate', scientificName:'Solanum lycopersicum'}]}};

afterEach(() => {cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers();});
const json = (data: unknown, status = 200) => ({ok:status < 400, status, json:async () => data}) as Response;
function station(respond: (body: {cropName:string; measurementId:number}, options:RequestInit) => Promise<Response> | Response, capture = () => json({...reading, id:42})) {
  vi.stubEnv('EXPO_PUBLIC_API_URL','http://station.local:18080');
  const fetcher = vi.fn(async (url: string, options: RequestInit) => {
    if (url.endsWith('/csrf')) return json({headerName:'X-CSRF-TOKEN',token:'fixture'});
    if (url.endsWith('/sensors/capture')) return capture();
    if (url.endsWith('/sensors')) return json(reading);
    if (url.endsWith('/api/crops/analyze')) return respond(JSON.parse(String(options.body)), options);
    throw new Error(`Unexpected URL ${url}`);
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}
async function openAnalysis() {
  render(<App />);
  await screen.findByText('● Conectado · http://station.local:18080');
  fireEvent.click(screen.getByRole('tab', {name:'FloraSort AI'}));
  await screen.findByText('Medición #41');
}
function search(value: string) {
  fireEvent.change(screen.getByRole('textbox', {name:'Nombre común o científico'}), {target:{value}});
  fireEvent.click(screen.getByRole('button', {name:/^Analizar cultivo/}));
}

it('shows the web Random Forest recommendation and restores a persisted theme', async () => {
  station(() => json(identified));
  await AsyncStorage.setItem('florasort-theme', 'light');
  const view = render(<App />);
  await screen.findByText('Modelo experimental · Random Forest');
  await screen.findByText('Cómo cultivar y cuidar');
  expect(screen.getAllByText('Calibración pendiente')[0]).toBeTruthy();
  fireEvent.click(screen.getByRole('button', {name:'Activar modo oscuro'}));
  await act(async () => {});
  view.unmount();
  render(<App />);
  expect(await screen.findByRole('button', {name:'Activar modo claro'})).toBeTruthy();
});

it('uses the saved measurement, validates input and renders suggestions, ranges and recommendations without internal details', async () => {
  const fetcher = station(({cropName, measurementId}, options) => {
    expect(options.credentials).toBe('include');
    expect(options.headers).toMatchObject({'X-CSRF-TOKEN':'fixture'});
    expect(measurementId).toBe(41);
    return json(cropName === 'tomatte' ? clarification : identified);
  });
  await openAnalysis();
  search('123');
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('2 a 100'));
  expect(fetcher.mock.calls.some(([url]) => url.endsWith('/api/crops/analyze'))).toBe(false);
  search('tomatte');
  fireEvent.click(await screen.findByRole('button', {name:/Solanum lycopersicum/}));
  await screen.findByText('Información insuficiente');
  expect(screen.getByRole('img', {name:'Tomate'})).toBeTruthy();
  expect(screen.getByText(/Óptimo · 6–7/)).toBeTruthy();
  expect(screen.getByText(/Sin calibrar · Potenciómetro/)).toBeTruthy();
  expect(screen.getByText('Hay lecturas sin calibrar.')).toBeTruthy();
  expect(screen.getByText(/Calibrar el sensor de pH\./)).toBeTruthy();
  expect(screen.queryByText(/Ollama|Qwen|ECOCROP|Alcance y limitaciones|Fuentes agronómicas/i)).toBeNull();
  fireEvent.click(screen.getByRole('button', {name:'Capturar nueva medición'}));
  await screen.findByText('Medición #42');
  expect(screen.queryByText('Información insuficiente')).toBeNull();
});

it('cancels obsolete responses and distinguishes unknown crops from unavailable analyses', async () => {
  let finish: (response: Response) => void = () => {};
  let signal: AbortSignal | null | undefined;
  station(({cropName}, options) => {
    if (cropName === 'tomate') {
      signal = options.signal;
      return new Promise(resolve => {finish = resolve;});
    }
    if (cropName === 'trigo') return json({type:'urn:plantclassifier:crop-unavailable'}, 503);
    return json({...clarification, requestedName: cropName, identification:{status:'UNKNOWN', crop:null, suggestions:[]}});
  });
  await openAnalysis();
  search('tomate');
  await screen.findByRole('button', {name:'Cancelar'});
  await act(async () => {});
  search('trigo');
  expect(signal?.aborted).toBe(true);
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('Análisis no disponible'));
  await act(async () => {finish(json(identified));});
  expect(screen.queryByText('Solanum lycopersicum')).toBeNull();
  search('xyzabcqwerty');
  await screen.findByText('Cultivo no identificado');
  expect(screen.queryByText('Comparación numérica')).toBeNull();
});

it('invalidates a pending analysis when the station disconnects and keeps its measurement visible', async () => {
  const {AppState} = await import('react-native');
  let finish: (response: Response) => void = () => {};
  let signal: AbortSignal | null | undefined;
  station((_body, options) => {
    signal = options.signal;
    return new Promise(resolve => {finish = resolve;});
  });
  await openAnalysis();
  search('tomate');
  await screen.findByRole('button', {name:'Cancelar'});
  await act(async () => {});
  await act(async () => {(AppState as unknown as {emit: (event:string, value:string) => void}).emit('blur', '');});
  expect(signal?.aborted).toBe(true);
  expect(screen.getByText('○ Sin conexión')).toBeTruthy();
  expect(screen.getByText('Medición #41')).toBeTruthy();
  await act(async () => {finish(json(identified));});
  expect(screen.queryByText('Comparación numérica')).toBeNull();
});
