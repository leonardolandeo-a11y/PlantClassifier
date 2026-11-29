import type { SensorData } from './sensor';
export type Compatibility = 'PRELIMINARY_COMPATIBLE' | 'PRELIMINARY_INCOMPATIBLE' | 'MARGINAL' | 'INSUFFICIENT_INFORMATION';
export type Quality = 'REAL' | 'SIMULATED' | 'UNCALIBRATED' | 'UNKNOWN' | 'MISSING';
export interface CropReference { optimalMin: number; optimalMax: number; absoluteMin: number; absoluteMax: number; unit: string; scope: string; sourceId: string }
export interface CropVariable { variable: string; measuredValue: number | null; unit: string; quality: Quality; documentedRange: CropReference | null; comparison: string; state: string; explanation: string }
export interface CropAnalysis {
  requestedName: string;
  measurement: Pick<SensorData, 'id' | 'ph' | 'temperature' | 'humidity' | 'soilMoisture' | 'capturedAt' | 'simulated' | 'phSource' | 'temperatureSource' | 'humiditySource' | 'soilMoistureSource' | 'soilStatus'>;
  identification: { status: 'IDENTIFIED' | 'NEEDS_CLARIFICATION' | 'UNKNOWN'; crop: { commonName: string; scientificName: string; description: string } | null; suggestions: { commonName: string; scientificName: string }[] };
  descriptionSource: string;
  agronomy: { catalogVersion: string; compatibility: Compatibility; variables: CropVariable[]; interpretation: { status: string; summary: string; recommendations: string[] }; limitations: string[]; sources: { id: string; title: string; url: string; section: string; accessedOn: string }[] };
}
