import type { DatedGoal, Nutrients100g, Totals } from '../data/types.ts';

export function goalFor(goals: DatedGoal[], day: string): DatedGoal | null {
  const sorted = [...goals].sort((a, b) => (a.starts_on < b.starts_on ? -1 : 1));
  return sorted.findLast((g) => g.starts_on <= day) ?? sorted[0] ?? null;
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function nutrientsFor(food: Nutrients100g, grams: number): Totals {
  return {
    kcal: round2((food.kcal_100g * grams) / 100),
    carbs_g: round2((food.carbs_100g * grams) / 100),
    protein_g: round2((food.protein_100g * grams) / 100),
    fat_g: round2((food.fat_100g * grams) / 100),
  };
}

export function sumTotals(entries: Totals[]): Totals {
  return entries.reduce<Totals>(
    (sum, e) => ({
      kcal: sum.kcal + e.kcal,
      carbs_g: sum.carbs_g + e.carbs_g,
      protein_g: sum.protein_g + e.protein_g,
      fat_g: sum.fat_g + e.fat_g,
    }),
    { kcal: 0, carbs_g: 0, protein_g: 0, fat_g: 0 },
  );
}

export function uniqueFoods<T extends { id: string }>(foods: (T | null)[], limit: number): T[] {
  return [...new Map(foods.filter((f) => f !== null).map((f) => [f.id, f])).values()].slice(0, limit);
}
