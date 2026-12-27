import type { Meal } from './data/types';

export const MEALS: readonly { value: Meal; label: string }[] = [
  { value: 'breakfast', label: 'Café da manhã' },
  { value: 'lunch', label: 'Almoço' },
  { value: 'dinner', label: 'Jantar' },
  { value: 'snack', label: 'Lanches' },
];
export const isMeal = (value: unknown): value is Meal => MEALS.some((meal) => meal.value === value);
