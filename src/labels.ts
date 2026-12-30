import type { Meal, Student } from './data/types';
import { formatNumber } from './lib/format';

export const MEALS: readonly { value: Meal; label: string }[] = [
  { value: 'breakfast', label: 'Café da manhã' },
  { value: 'lunch', label: 'Almoço' },
  { value: 'dinner', label: 'Jantar' },
  { value: 'snack', label: 'Lanches' },
];
export const isMeal = (value: unknown): value is Meal => MEALS.some((meal) => meal.value === value);

export const studentName = ({ name }: Student) => name.trim() || 'Aluno sem nome';
export const studentSummary = ({ goal_kcal, suggestion_kcal }: Student) =>
  `${suggestion_kcal === null ? 'Sem sugestão' : `Sugestão de ${formatNumber(suggestion_kcal)} kcal`} · ${
    goal_kcal === null ? 'ainda não definiu a meta' : `meta de ${formatNumber(goal_kcal)} kcal`
  }`;

export const ACTIVITIES = [
  { value: 'sedentary', label: 'Pouca', hint: 'Passo a maior parte do dia sentado' },
  { value: 'light', label: 'Leve', hint: 'Caminho ou treino de 1 a 3 dias por semana' },
  { value: 'moderate', label: 'Moderada', hint: 'Treino de 3 a 5 dias por semana' },
  { value: 'high', label: 'Alta', hint: 'Treino quase todo dia ou tenho trabalho pesado' },
] as const;
export const OBJECTIVES = [
  { value: 'lose', label: 'Perder peso' },
  { value: 'maintain', label: 'Manter' },
  { value: 'gain', label: 'Ganhar peso' },
] as const;
