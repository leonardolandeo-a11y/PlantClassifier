import { httpClient } from './httpClient';
import type { CropAnalysis } from '../types/crops';
export const cropsApi = {
  async analyze(cropName: string, measurementId: number, signal: AbortSignal): Promise<CropAnalysis> {
    const result = await httpClient.request<CropAnalysis>('/api/crops/analyze', { mutation: true, body: { cropName, measurementId }, signal });
    if (!result || result.measurement.id !== measurementId) throw new Error('La respuesta no corresponde a la medición seleccionada. Vuelve a analizar.');
    return result;
  },
};
