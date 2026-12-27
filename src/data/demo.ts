import { nutrientsFor, uniqueFoods } from '../lib/diary.ts';
import { searchFoods } from '../lib/search.ts';
import foods from './foods.json' with { type: 'json' };
import type { DataSource, DatedGoal, Entry, Food } from './types.ts';

const KEY = 'ifapp-demo';

type State = { signedIn: boolean; goals: DatedGoal[]; entries: Entry[] };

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
  const food = (id: string | null) => foods.find((f) => f.id === id) ?? null;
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
      return searchFoods(foods, query);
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
