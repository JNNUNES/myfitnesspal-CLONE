import { parseBirthDate, parseNumber } from './format.ts';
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

const MAX_KCAL = 10000;
const between = (n: number | null, min: number, max: number): n is number => n !== null && n >= min && n <= max;

// Os limites repetem os do banco (supabase/migrations)
export function readProfile(
  form: ProfileForm,
  today: string,
): { ok: true; body: Body } | { ok: false; errors: ProfileErrors } {
  const errors: ProfileErrors = {};
  const birthDate = parseBirthDate(form.birthDate);
  const heightCm = parseNumber(form.height);
  const weightKg = parseNumber(form.weight);

  if (!birthDate || birthDate <= '1900-01-01' || birthDate > today) errors.birthDate = 'Use o formato dia/mês/ano, como 25/08/1990.';
  else if (ageOn(birthDate, today) < MIN_AGE) errors.birthDate = `O app é só para maiores de ${MIN_AGE} anos.`;
  if (!form.sex) errors.sex = 'Escolha uma opção.';
  if (!between(heightCm, 100, 250) || !Number.isInteger(heightCm)) errors.height = 'Informe a altura em centímetros, como 170.';
  if (!between(weightKg, 25, 400)) errors.weight = 'Informe o peso em quilos, como 72,5.';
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
