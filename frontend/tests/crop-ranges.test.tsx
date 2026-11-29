import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RangeBar } from '../src/components/crops/RangeBar';
import type { CropVariable } from '../src/types/crops';
const variable: CropVariable = { variable: 'ph', measuredValue: 6.5, unit: 'pH', quality: 'SIMULATED', comparison: 'WITHIN_OPTIMAL', state: 'WITHIN_OPTIMAL', explanation: 'Comparación numérica.', documentedRange: { optimalMin: 5.5, optimalMax: 6.8, absoluteMin: 5, absoluteMax: 7.5, unit: 'pH', sourceId: 'test', scope: 'Suelo' } };
describe('documented range axis', () => {
  it.each([4,5,5.5,6.8,7.5,10])('plots %s without clipping or compatibility percentages', value => {
    const { container } = render(<RangeBar variable={{ ...variable, measuredValue: value }} />);
    const figure = screen.getByRole('img');
    expect(figure).toHaveAccessibleName(/No representa aptitud real/);
    const marker = container.querySelector<HTMLElement>('.crop-range-marker')!;
    const left = parseFloat(marker.style.left);
    expect(left).toBeGreaterThan(0); expect(left).toBeLessThan(100);
    expect(marker.dataset.value).toBe(String(value));
    expect(figure.textContent).not.toContain('%');
    expect(container.querySelectorAll('.crop-range-limit')).toHaveLength(2);
  });
  it('does not draw absent readings or references', () => {
    const view = render(<RangeBar variable={{ ...variable, measuredValue: null }} />);
    expect(screen.queryByRole('img')).toBeNull();
    view.rerender(<RangeBar variable={{ ...variable, documentedRange: null }} />);
    expect(screen.queryByRole('img')).toBeNull();
  });
});
