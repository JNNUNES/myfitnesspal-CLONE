export type Sex = 'female' | 'male';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'high';
export type Objective = 'lose' | 'maintain' | 'gain';

export type Body = {
  sex: Sex;
  birthDate: string;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  objective: Objective;
};

export type Goal = { kcal: number; carbs_pct: number; protein_pct: number; fat_pct: number };
export type Notice = 'minimum' | 'underweight' | null;

export const MIN_AGE = 18;
export const MIN_KCAL: Record<Sex, number> = { female: 1200, male: 1500 };
export const DEFAULT_MACROS = { carbs_pct: 50, protein_pct: 20, fat_pct: 30 };

const ACTIVITY_FACTOR: Record<Activity, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 };
const OBJECTIVE_KCAL: Record<Objective, number> = { lose: -500, maintain: 0, gain: 300 };
const UNDERWEIGHT_BMI = 18.5;

/** Datas no formato AAAA-MM-DD, que se comparam como texto. */
export function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

/** Mifflin-St Jeor. Padrões a revisar por nutricionista: ver replica/architecture.md. */
export function suggestGoal(body: Body, today: string): { kcal: number; notice: Notice } {
  const resting =
    10 * body.weightKg + 6.25 * body.heightCm - 5 * ageOn(body.birthDate, today) + (body.sex === 'male' ? 5 : -161);
  const underweight = body.weightKg / (body.heightCm / 100) ** 2 < UNDERWEIGHT_BMI && body.objective === 'lose';
  const wanted = resting * ACTIVITY_FACTOR[body.activity] + (underweight ? 0 : OBJECTIVE_KCAL[body.objective]);
  const kcal = Math.max(Math.round(wanted / 10) * 10, MIN_KCAL[body.sex]);
  return { kcal, notice: underweight ? 'underweight' : kcal > wanted + 5 ? 'minimum' : null };
}

export function macroGrams(goal: Goal) {
  return {
    carbs: Math.round((goal.kcal * goal.carbs_pct) / 100 / 4),
    protein: Math.round((goal.kcal * goal.protein_pct) / 100 / 4),
    fat: Math.round((goal.kcal * goal.fat_pct) / 100 / 9),
  };
}
