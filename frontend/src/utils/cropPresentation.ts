import type { Compatibility, CropAnalysis, CropVariable, Quality } from '../types/crops';

export const labels: Record<string, string> = { ph: 'pH del suelo', temperature: 'Temperatura', humidity: 'Humedad del aire', soilMoisture: 'Humedad del suelo' };
export const qualities: Record<Quality, string> = { REAL: 'Origen real declarado', SIMULATED: 'Simulada', UNCALIBRATED: 'Sin calibrar', UNKNOWN: 'Origen sin confirmar', MISSING: 'Sin lectura' };
export const states: Record<string, string> = { WITHIN_OPTIMAL: 'Dentro del óptimo', OUTSIDE_OPTIMAL: 'Fuera del óptimo', OUTSIDE_ABSOLUTE: 'Fuera del límite absoluto', NO_COMPARABLE_REFERENCE: 'Sin referencia comparable', NOT_COMPARABLE: 'No comparable', ...qualities };
export const compatibility: Record<Compatibility, string> = { PRELIMINARY_COMPATIBLE: 'Compatible en las variables evaluadas', PRELIMINARY_INCOMPATIBLE: 'Incompatibilidad preliminar', MARGINAL: 'Condiciones marginales', INSUFFICIENT_INFORMATION: 'Información insuficiente' };
export const sources: Record<string, string> = { software: 'Simulador de software', dht11: 'DHT11', potentiometer: 'Potenciómetro · sin calibrar', 'calibrated-ph-probe': 'Sonda de pH calibrada', 'resistive-analog': 'Sensor resistivo analógico' };
export const calibrationLabels: Record<string, string> = { calibrated: 'Declarada por dispositivo', 'calibration-pending': 'Pendiente', invalid: 'Lectura inválida' };
export const date = (value: string | null) => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('es-PE') : 'Fecha no registrada';
export const number = (value: number | null | undefined) => value == null ? '—' : new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 }).format(value);
export const cropPhotos: Record<string, string> = {
  'Solanum lycopersicum': 'tomate', 'Lycopersicon esculentum': 'tomate',
  'Phaseolus vulgaris': 'frijol', 'Lactuca sativa': 'lechuga', 'Cucumis melo': 'melon', 'Citrullus lanatus': 'sandia',
};

export function cropResultDisplay({ agronomy, measurement }: CropAnalysis) {
  const simulated = measurement.simulated === true || agronomy.variables.some(variable => variable.quality === 'SIMULATED');
  const uncalibrated = agronomy.variables.some(variable => variable.quality === 'UNCALIBRATED');
  const readingWarning = simulated && uncalibrated ? 'Hay lecturas simuladas y sin calibrar.'
    : simulated ? 'Hay lecturas simuladas.'
    : uncalibrated ? 'Hay lecturas sin calibrar.' : null;
  const recommendations = agronomy.interpretation.recommendations.map(text =>
    agronomy.sources.reduce((display, source) => display.replaceAll(` (${source.id})`, ''), text));
  return { readingWarning, recommendations };
}

/** Positions are a numeric axis, never a compatibility score. Include outliers rather than clipping them. */
export function cropRangeAxis(variable: CropVariable) {
  const r = variable.documentedRange, value = variable.measuredValue;
  if (!r || value == null || ![value, r.absoluteMin, r.absoluteMax, r.optimalMin, r.optimalMax].every(Number.isFinite)) return null;
  const min = Math.min(value, r.absoluteMin), max = Math.max(value, r.absoluteMax);
  const padding = Math.max((max - min) * .12, .1), low = min - padding, span = max - min + padding * 2;
  const position = (n: number) => (n - low) / span * 100;
  return { r, value, position };
}
