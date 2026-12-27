import { nutrientsFor, uniqueFoods } from '../lib/diary.ts';
import type { DataSource, DatedGoal, Entry, Food } from './types.ts';

const KEY = 'ifapp-demo';

type State = { signedIn: boolean; goals: DatedGoal[]; entries: Entry[] };

const sample = (
  name: string,
  [kcal_100g, carbs_100g, protein_100g, fat_100g]: [number, number, number, number],
  portion_label: string | null = null,
  portion_grams: number | null = null,
): Food => ({ id: `demo-${name}`, name, kcal_100g, carbs_100g, protein_100g, fat_100g, portion_label, portion_grams });

// Valores aproximados, só para experimentar o app. A base real virá da TACO.
const FOODS: Food[] = [
  sample('Arroz branco, cozido', [128, 28.1, 2.5, 0.2], '1 colher de servir', 45),
  sample('Feijão carioca, cozido', [76, 13.6, 4.8, 0.5], '1 concha', 90),
  sample('Frango, peito grelhado', [159, 0, 32, 2.5], '1 filé', 100),
  sample('Ovo de galinha, cozido', [146, 0.6, 13.3, 9.5], '1 ovo', 50),
  sample('Pão francês', [300, 58.6, 8, 3.1], '1 unidade', 50),
  sample('Banana prata', [98, 26, 1.3, 0.1], '1 unidade', 70),
  sample('Maçã com casca', [63, 16.6, 0.2, 0.2], '1 unidade', 130),
  sample('Mandioca, cozida', [125, 30.1, 0.6, 0.3]),
  sample('Alface crespa, crua', [11, 1.7, 1.3, 0.2]),
  sample('Queijo minas frescal', [264, 3.2, 17.4, 20.2], '1 fatia', 30),
  sample('Café coado, sem açúcar', [9, 1.5, 0.7, 0.1], '1 xícara', 50),
  sample('Azeite de oliva', [884, 0, 0, 100], '1 colher de sopa', 8),
];

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Funciona sem conta nem internet. Os dados ficam só neste aparelho. */
export function createDemo(storage: Pick<Storage, 'getItem' | 'setItem'>): DataSource {
  const saved = storage.getItem(KEY);
  const state: State = saved ? JSON.parse(saved) : { signedIn: false, goals: [], entries: [] };
  const listeners = new Set<(signedIn: boolean) => void>();

  const save = () => storage.setItem(KEY, JSON.stringify(state));
  const setSignedIn = (signedIn: boolean) => {
    state.signedIn = signedIn;
    save();
    listeners.forEach((listener) => listener(signedIn));
  };
  const food = (id: string | null) => FOODS.find((f) => f.id === id) ?? null;
  const required = <T>(value: T | null | undefined): T => {
    if (value == null) throw new Error('not found');
    return value;
  };
  const entry = (id: string) => required(state.entries.find((e) => e.id === id));

  return {
    onSession(listener) {
      listeners.add(listener);
      listener(state.signedIn);
      return () => void listeners.delete(listener);
    },
    async signUp() {
      setSignedIn(true);
      return true;
    },
    async signIn() {
      setSignedIn(true);
    },
    async signOut() {
      setSignedIn(false);
    },
    async getGoals() {
      return state.goals;
    },
    async saveOnboarding(_profile, _weightKg, goal) {
      state.goals = [...state.goals.filter((g) => g.starts_on !== goal.starts_on), goal];
      save();
    },
    async searchFoods(query) {
      const words = plain(query).trim().split(/\s+/);
      return FOODS.filter((f) => words.every((word) => plain(f.name).includes(word)));
    },
    async recentFoods() {
      return uniqueFoods(state.entries.map((e) => food(e.food_id)).reverse(), 10);
    },
    async getFood(id) {
      return required(food(id));
    },
    async getEntries(day) {
      return state.entries.filter((e) => e.entry_date === day);
    },
    async getEntry(id) {
      return entry(id);
    },
    async addEntry(added) {
      if (state.entries.some((e) => e.id === added.id)) return;
      const { name, kcal_100g, carbs_100g, protein_100g, fat_100g } = required(food(added.food_id));
      const nutrients = { kcal_100g, carbs_100g, protein_100g, fat_100g };
      state.entries.push({ ...added, food_name: name, ...nutrients, ...nutrientsFor(nutrients, added.grams) });
      save();
    },
    async updateEntry(id, changes) {
      const current = entry(id);
      Object.assign(current, changes, nutrientsFor(current, changes.grams));
      save();
    },
    async deleteEntry(id) {
      state.entries = state.entries.filter((e) => e.id !== id);
      save();
    },
  };
}
