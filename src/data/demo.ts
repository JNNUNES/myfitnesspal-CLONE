import { nutrientsFor, uniqueFoods } from '../lib/diary.ts';
import { searchFoods } from '../lib/search.ts';
import publicFoods from './foods.json' with { type: 'json' };
import type { DataSource, DatedGoal, Entry, Food, Profile, Weight } from './types.ts';

const KEY = 'ifapp-demo';

type OwnFood = Food & { search_terms: null; popular: false };
type State = {
  signedIn: boolean;
  profile: Profile | null;
  goals: DatedGoal[];
  weights: Weight[];
  foods: OwnFood[];
  entries: Entry[];
};
const empty = (): State => ({ signedIn: false, profile: null, goals: [], weights: [], foods: [], entries: [] });

/** Funciona sem conta nem internet. Os dados ficam só neste aparelho. */
export function createDemo(storage: Pick<Storage, 'getItem' | 'setItem'>): DataSource {
  const saved = storage.getItem(KEY);
  const state: State = { ...empty(), ...(saved ? JSON.parse(saved) : null) };
  const listeners = new Set<(signedIn: boolean) => void>();

  const save = () => storage.setItem(KEY, JSON.stringify(state));
  const setSignedIn = (signedIn: boolean) => {
    state.signedIn = signedIn;
    save();
    listeners.forEach((listener) => listener(signedIn));
  };
  const food = (id: string | null): Food | null => {
    const found = publicFoods.find((f) => f.id === id);
    return found ? { ...found, source: 'public' } : (state.foods.find((f) => f.id === id) ?? null);
  };
  const putWeight = (weight: Weight) => {
    state.weights = [...state.weights.filter((w) => w.entry_date !== weight.entry_date), weight].sort((a, b) =>
      a.entry_date < b.entry_date ? -1 : 1,
    );
  };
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
    async deleteAccount() {
      Object.assign(state, empty());
      setSignedIn(false);
    },
    async getGoals() {
      return state.goals;
    },
    async getProfile() {
      return state.profile;
    },
    async saveOnboarding(profile, weightKg, goal) {
      state.profile = profile;
      if (weightKg !== null) putWeight({ entry_date: goal.starts_on, weight_kg: weightKg });
      state.goals = [...state.goals.filter((g) => g.starts_on !== goal.starts_on), goal];
      save();
    },
    async getWeights() {
      return state.weights;
    },
    async saveWeight(weight) {
      putWeight(weight);
      save();
    },
    async deleteWeight(day) {
      state.weights = state.weights.filter((w) => w.entry_date !== day);
      save();
    },
    async searchFoods(query) {
      const found = publicFoods.map((f) => ({ ...f, source: 'public' }));
      return [...searchFoods(state.foods, query), ...searchFoods(found, query)].slice(0, 50);
    },
    async recentFoods() {
      return uniqueFoods(state.entries.map((e) => food(e.food_id)).reverse(), 10);
    },
    async getFood(id) {
      return required(food(id));
    },
    async saveFood(added) {
      state.foods = [
        ...state.foods.filter((f) => f.id !== added.id),
        { ...added, source: 'user', search_terms: null, popular: false },
      ];
      save();
    },
    async deleteFood(id) {
      if (!state.foods.some((f) => f.id === id)) return;
      state.foods = state.foods.filter((f) => f.id !== id);
      state.entries.forEach((e) => {
        if (e.food_id === id) e.food_id = null;
      });
      save();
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
