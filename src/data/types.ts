import type { Activity, Goal, Objective, Sex } from '../lib/goal.ts';

// Os nomes seguem as colunas do banco (supabase/migrations)
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type Nutrients100g = { kcal_100g: number; carbs_100g: number; protein_100g: number; fat_100g: number };
export type Totals = { kcal: number; carbs_g: number; protein_g: number; fat_g: number };

/** source 'user' é o alimento criado pela própria pessoa. */
export type Food = Nutrients100g & {
  id: string;
  source: string;
  name: string;
  portion_label: string | null;
  portion_grams: number | null;
};

export type NewFood = Omit<Food, 'source'>;

export type NewEntry = { id: string; entry_date: string; meal: Meal; food_id: string; grams: number };
export type Entry = Omit<NewEntry, 'food_id'> & Nutrients100g & Totals & { food_id: string | null; food_name: string };

export type Profile = {
  birth_date: string;
  sex: Sex;
  height_cm: number;
  activity_level: Activity;
  objective: Objective;
  consent_version: string;
};
export type DatedGoal = Goal & { starts_on: string };
export type Weight = { entry_date: string; weight_kg: number };

export interface DataSource {
  onSession(listener: (signedIn: boolean) => void): () => void;
  /** Resolve com false quando falta confirmar o e-mail. */
  signUp(email: string, password: string): Promise<boolean>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Apaga todos os dados da pessoa neste app, sem volta, e sai. */
  deleteAccount(): Promise<void>;

  getGoals(): Promise<DatedGoal[]>;
  getProfile(): Promise<Profile | null>;
  /** weightKg nulo não registra peso. */
  saveOnboarding(profile: Profile, weightKg: number | null, goal: DatedGoal): Promise<void>;

  /** Em ordem de data. */
  getWeights(): Promise<Weight[]>;
  /** Um peso por dia: salvar de novo substitui. */
  saveWeight(weight: Weight): Promise<void>;
  deleteWeight(day: string): Promise<void>;

  searchFoods(query: string): Promise<Food[]>;
  recentFoods(): Promise<Food[]>;
  getFood(id: string): Promise<Food>;
  /** Cria ou corrige um alimento próprio. Repetir o mesmo id não duplica. */
  saveFood(food: NewFood): Promise<void>;
  /** Os registros do diário continuam com os valores copiados. */
  deleteFood(id: string): Promise<void>;

  getEntries(day: string): Promise<Entry[]>;
  getEntry(id: string): Promise<Entry>;
  /** Repetir o mesmo id não duplica o registro. */
  addEntry(entry: NewEntry): Promise<void>;
  updateEntry(id: string, changes: Pick<NewEntry, 'grams' | 'meal'>): Promise<void>;
  deleteEntry(id: string): Promise<void>;
}
