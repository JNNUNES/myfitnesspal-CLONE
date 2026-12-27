import type { Activity, Goal, Objective, Sex } from '../lib/goal.ts';

// Os nomes seguem as colunas do banco (supabase/migrations)
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type Nutrients100g = { kcal_100g: number; carbs_100g: number; protein_100g: number; fat_100g: number };
export type Totals = { kcal: number; carbs_g: number; protein_g: number; fat_g: number };

export type Food = Nutrients100g & {
  id: string;
  name: string;
  portion_label: string | null;
  portion_grams: number | null;
};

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

export interface DataSource {
  onSession(listener: (signedIn: boolean) => void): () => void;
  /** Resolve com false quando falta confirmar o e-mail. */
  signUp(email: string, password: string): Promise<boolean>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;

  getGoals(): Promise<DatedGoal[]>;
  saveOnboarding(profile: Profile, weightKg: number, goal: DatedGoal): Promise<void>;

  searchFoods(query: string): Promise<Food[]>;
  recentFoods(): Promise<Food[]>;
  getFood(id: string): Promise<Food>;

  getEntries(day: string): Promise<Entry[]>;
  getEntry(id: string): Promise<Entry>;
  /** Repetir o mesmo id não duplica o registro. */
  addEntry(entry: NewEntry): Promise<void>;
  updateEntry(id: string, changes: Pick<NewEntry, 'grams' | 'meal'>): Promise<void>;
  deleteEntry(id: string): Promise<void>;
}
