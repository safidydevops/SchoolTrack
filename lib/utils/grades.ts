export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function normalizeTo20(value: number, maxValue: number): number {
  if (maxValue <= 0) return 0;
  return clamp((value / maxValue) * 20, 0, 20);
}

export function gradeColor20(valueOn20: number): string {
  if (valueOn20 < 10) return '#EF4444'; // rouge
  if (valueOn20 < 12) return '#F59E0B'; // orange
  return '#10B981'; // vert
}

export type WeightedAverageInput = {
  value: number;
  maxValue: number;
  coefficient: number;
};

/**
 * Moyenne pondérée ramenée sur 20.
 *
 * On calcule \( \frac{\sum (value/maxValue) * coeff}{\sum coeff} * 20 \)
 */
export function weightedAverage20(items: WeightedAverageInput[]): number {
  let num = 0;
  let den = 0;
  for (const it of items) {
    const coeff = it.coefficient ?? 1;
    if (coeff <= 0) continue;
    num += (it.maxValue > 0 ? it.value / it.maxValue : 0) * coeff;
    den += coeff;
  }
  if (den === 0) return 0;
  return clamp((num / den) * 20, 0, 20);
}

