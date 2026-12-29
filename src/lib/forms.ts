import type { NewFood, Weight } from '../data/types.ts';
import { round2 } from './diary.ts';
import { parseDate, parseNumber } from './format.ts';
import { ageOn, MIN_AGE, MIN_KCAL, type Activity, type Body, type Goal, type Objective, type Sex } from './goal.ts';

export type ProfileForm = {
  birthDate: string;
  sex: Sex | null;
  height: string;
  weight: string;
  activity: Activity | null;
  objective: Objective | null;
  consent: boolean;
};
export type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

export type GoalForm = { kcal: string; carbs: string; protein: string; fat: string };
export type GoalErrors = { kcal?: string; macros?: string };

export type FoodForm = {
  name: string;
  kcal: string;
  carbs: string;
  protein: string;
  fat: string;
  portionLabel: string;
  portionGrams: string;
};
export type FoodErrors = Partial<Record<keyof FoodForm | 'total', string>>;

export type WeightForm = { date: string; weight: string };
export type WeightErrors = Partial<Record<keyof WeightForm, string>>;

export const MAX_GRAMS = 10000;
// Os rótulos arredondam cada valor, então a soma pode passar um pouco de 100
const MAX_NUTRIENTS = 102;
const WEIGHT_HINT = 'Informe o peso em quilos, como 72,5.';
const isWeight = (n: number | null): n is number => between(n, 25, 400);
const MAX_KCAL = 10000;
const between = (n: number | null, min: number, max: number): n is number => n !== null && n >= min && n <= max;

// Os limites repetem os do banco (supabase/migrations)
export function readProfile(
  form: ProfileForm,
  today: string,
): { ok: true; body: Body } | { ok: false; errors: ProfileErrors } {
  const errors: ProfileErrors = {};
  const birthDate = parseDate(form.birthDate);
  const heightCm = parseNumber(form.height);
  const weightKg = parseNumber(form.weight);

  if (!birthDate || birthDate <= '1900-01-01' || birthDate > today) errors.birthDate = 'Use o formato dia/mês/ano, como 25/08/1990.';
  else if (ageOn(birthDate, today) < MIN_AGE) errors.birthDate = `O app é só para maiores de ${MIN_AGE} anos.`;
  if (!form.sex) errors.sex = 'Escolha uma opção.';
  if (!between(heightCm, 100, 250) || !Number.isInteger(heightCm)) errors.height = 'Informe a altura em centímetros, como 170.';
  if (!isWeight(weightKg)) errors.weight = WEIGHT_HINT;
  if (!form.activity) errors.activity = 'Escolha uma opção.';
  if (!form.objective) errors.objective = 'Escolha uma opção.';
  if (!form.consent) errors.consent = 'Precisamos da sua autorização para calcular a meta.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    body: {
      birthDate: birthDate!,
      sex: form.sex!,
      heightCm: heightCm!,
      weightKg: weightKg!,
      activity: form.activity!,
      objective: form.objective!,
    },
  };
}

export function readGoal(form: GoalForm, sex: Sex): { ok: true; goal: Goal } | { ok: false; errors: GoalErrors } {
  const errors: GoalErrors = {};
  const kcal = parseNumber(form.kcal);
  const macros = [form.carbs, form.protein, form.fat].map(parseNumber);

  if (!between(kcal, MIN_KCAL[sex], MAX_KCAL) || !Number.isInteger(kcal)) {
    errors.kcal = `Informe um número inteiro a partir de ${MIN_KCAL[sex].toLocaleString('pt-BR')} kcal.`;
  }
  if (!macros.every(Number.isInteger) || macros.reduce<number>((sum, n) => sum + (n ?? 0), 0) !== 100) {
    errors.macros = 'Os três percentuais precisam ser inteiros e somar 100.';
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const [carbs_pct, protein_pct, fat_pct] = macros as number[];
  return { ok: true, goal: { kcal: kcal!, carbs_pct, protein_pct, fat_pct } };
}

export function readFood(form: FoodForm): { ok: true; food: Omit<NewFood, 'id'> } | { ok: false; errors: FoodErrors } {
  const errors: FoodErrors = {};
  const name = form.name.trim();
  const label = form.portionLabel.trim();
  const [kcal, carbs, protein, fat, grams] = [form.kcal, form.carbs, form.protein, form.fat, form.portionGrams].map(parseNumber);

  if (!name || name.length > 200) errors.name = 'Dê um nome ao alimento, com até 200 letras.';
  if (!between(kcal, 0, 910)) errors.kcal = 'Informe as calorias em 100 g, de 0 a 910.';
  for (const [key, value] of [['carbs', carbs], ['protein', protein], ['fat', fat]] as const) {
    if (!between(value, 0, 100)) errors[key] = 'Informe os gramas em 100 g, de 0 a 100. Se não tiver, use 0.';
  }
  if (!errors.carbs && !errors.protein && !errors.fat && carbs! + protein! + fat! > MAX_NUTRIENTS) {
    errors.total = 'A soma passa de 100 g. Confira se os valores são da coluna de 100 g do rótulo.';
  }
  const hasPortion = label !== '' || form.portionGrams.trim() !== '';
  if (hasPortion && (!label || label.length > 60)) errors.portionLabel = 'Descreva a medida, como 1 fatia.';
  if (hasPortion && !between(grams, 0.01, MAX_GRAMS)) errors.portionGrams = 'Informe quantos gramas tem a medida.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    food: {
      name,
      kcal_100g: round2(kcal!),
      carbs_100g: round2(carbs!),
      protein_100g: round2(protein!),
      fat_100g: round2(fat!),
      portion_label: hasPortion ? label : null,
      portion_grams: hasPortion ? round2(grams!) : null,
    },
  };
}

export function readWeight(
  form: WeightForm,
  today: string,
): { ok: true; weight: Weight } | { ok: false; errors: WeightErrors } {
  const errors: WeightErrors = {};
  const day = parseDate(form.date);
  const kg = parseNumber(form.weight);
  if (!day || day <= '1900-01-01' || day > today) errors.date = 'Use o formato dia/mês/ano, até a data de hoje.';
  if (!isWeight(kg)) errors.weight = WEIGHT_HINT;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, weight: { entry_date: day!, weight_kg: round2(kg!) } };
}
