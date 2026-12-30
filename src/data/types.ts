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
type Eaten = Nutrients100g & Totals & { id: string; meal: Meal; grams: number; food_id: string | null; food_name: string };
/** suggestion_id aponta para o item da sugestão do personal que a pessoa seguiu. */
export type Entry = Eaten & { entry_date: string; suggestion_id: string | null };

/** Item da sugestão que o personal monta para um aluno. */
export type Suggested = Eaten & { student_id: string };
export type NewSuggested = Omit<NewEntry, 'entry_date'> & { student_id: string };
export type Student = { id: string; name: string; goal_kcal: number | null; suggestion_kcal: number | null };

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

  /** A sugestão que a própria pessoa recebeu do personal. */
  getMySuggestion(): Promise<Suggested[]>;
  /** Registra os itens no diário. Um item já registrado no dia não duplica. */
  follow(day: string, items: Suggested[]): Promise<void>;

  /** Alunos ativos de quem chama. Vazio para quem não é personal. */
  getStudents(): Promise<Student[]>;
  /** A sugestão que quem chama montou para o aluno. */
  getSuggestion(studentId: string): Promise<Suggested[]>;
  getSuggested(id: string): Promise<Suggested>;
  /** Repetir o mesmo id não duplica o item. */
  addSuggested(item: NewSuggested): Promise<void>;
  updateSuggested(id: string, changes: Pick<NewSuggested, 'grams' | 'meal'>): Promise<void>;
  /** O que o aluno já registrou continua no diário dele. */
  deleteSuggested(id: string): Promise<void>;
  /** Só copia se o aluno de destino ainda não tiver sugestão. */
  copySuggestion(fromStudentId: string, toStudentId: string): Promise<void>;
}
