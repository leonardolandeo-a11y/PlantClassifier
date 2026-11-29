import type { CropAnalysis } from '../types/crops';

type CropClient = { request<T>(path: string, options: {mutation: boolean; body: unknown; signal: AbortSignal}): Promise<T | null> };

export function createCropsApi(client: CropClient) {
  return {
    async analyze(cropName: string, measurementId: number, signal: AbortSignal): Promise<CropAnalysis> {
      const result = await client.request<CropAnalysis>('/api/crops/analyze', { mutation: true, body: { cropName, measurementId }, signal });
      if (!result || result.measurement.id !== measurementId) throw new Error('La respuesta no corresponde a la medición seleccionada. Vuelve a analizar.');
      return result;
    },
  };
}
