export class HttpProblem extends Error {
  constructor(message: string, public readonly status: number, public readonly category: string) { super(message); }
}

export const unavailableCropCategories = new Set(['crop-unavailable', 'crop-disabled', 'crop-timeout', 'crop-busy']);

export function cropProblem(status: number, category?: string) {
  const cropMessages: Record<string, string> = {
    'crop-disabled': 'Por el momento no se puede identificar este cultivo.',
    'crop-unavailable': 'Por el momento no se puede completar la consulta.',
    'crop-busy': 'Hay otra consulta en curso. Inténtalo en unos segundos.',
    'crop-timeout': 'La consulta tardó demasiado. Vuelve a intentarlo.',
    'crop-response': 'No se pudo confirmar el resultado.',
    'measurement-not-found': 'La medición ya no está disponible. Realiza una nueva captura.',
    'measurement-invalid': 'La medición contiene valores inválidos y no se puede evaluar.',
    'crop-input': 'Revisa el nombre del cultivo y la medición.',
    'invalid-request': 'Introduce un nombre común o científico válido, de 2 a 100 caracteres.',
  };
  return new HttpProblem(cropMessages[category ?? ''] ?? 'Vuelve a intentar el análisis.', status, category ?? 'crop-error');
}
