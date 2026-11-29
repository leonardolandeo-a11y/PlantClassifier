import { useEffect, useRef, useState } from 'react';
import type { CropAnalysis } from '../types/crops';
import { HttpProblem, unavailableCropCategories } from '../api/problems';

type Analyze = (name: string, measurementId: number, signal: AbortSignal) => Promise<CropAnalysis>;

// The workspace key is scoped to the measurement and capture phase by each caller.
export function useCropAnalysis(name: string, setName: (name: string) => void, measurementId: number | undefined, busy: boolean, request: Analyze) {
  const [result, setResult] = useState<CropAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ text: string; unavailable: boolean } | null>(null);
  const pending = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  useEffect(() => () => { sequence.current++; pending.current?.abort(); }, []);
  const invalidate = () => { sequence.current++; pending.current?.abort(); setResult(null); setLoading(false); setError(null); };
  const edit = (value: string) => { invalidate(); setName(value); };
  const analyze = async (value = name) => {
    invalidate();
    const clean = value.trim();
    if (clean.length < 2 || clean.length > 100 || !/^[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+|\.(?: )?[\p{L}\p{M}]+)*\.?$/u.test(clean)) { setError({ text: 'Escribe un nombre común o científico de 2 a 100 caracteres, sin números ni instrucciones.', unavailable: false }); return; }
    if (measurementId == null || busy) return;
    const controller = new AbortController(); pending.current = controller;
    const current = ++sequence.current; setLoading(true);
    try {
      const response = await request(clean, measurementId, controller.signal);
      if (sequence.current === current && !controller.signal.aborted) setResult(response);
    } catch (cause) {
      if (sequence.current === current && !controller.signal.aborted) setError({ text: cause instanceof Error ? cause.message : 'No se pudo analizar el cultivo.', unavailable: cause instanceof HttpProblem && unavailableCropCategories.has(cause.category) });
    } finally { if (sequence.current === current) setLoading(false); }
  };
  return { result, loading, error, invalidate, edit, analyze };
}
