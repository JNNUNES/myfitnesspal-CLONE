import type { Weight } from '../data/types.ts';

const STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100];
const MAX_INTERVALS = 5;
const UNUSUAL_CHANGE = 0.1;

const time = (day: string) => Date.parse(day);

/** Posições de 0 a 1, com (0, 0) no canto superior esquerdo. Espera pesos em ordem de data. */
export function weightChart(weights: Weight[]) {
  const kgs = weights.map((w) => w.weight_kg);
  const range = (step: number) => {
    const low = Math.floor(Math.min(...kgs) / step) * step;
    const high = Math.ceil(Math.max(...kgs) / step) * step;
    return low === high ? { low: low - step, high: high + step } : { low, high };
  };
  const step = STEPS.find((s) => (range(s).high - range(s).low) / s <= MAX_INTERVALS)!;
  const { low, high } = range(step);
  const y = (kg: number) => (high - kg) / (high - low);

  const first = time(weights[0].entry_date);
  const span = time(weights.at(-1)!.entry_date) - first;
  return {
    points: weights.map((w) => ({ x: span ? (time(w.entry_date) - first) / span : 0.5, y: y(w.weight_kg) })),
    ticks: Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step).map((kg) => ({ kg, y: y(kg) })),
  };
}

/** Diferença grande para o registro mais próximo de outro dia: provável erro de digitação. */
export function isUnusual(weights: Weight[], added: Weight): boolean {
  const distance = (w: Weight) => Math.abs(time(w.entry_date) - time(added.entry_date));
  const [nearest] = weights.filter((w) => w.entry_date !== added.entry_date).sort((a, b) => distance(a) - distance(b));
  return !!nearest && Math.abs(added.weight_kg - nearest.weight_kg) > nearest.weight_kg * UNUSUAL_CHANGE;
}
