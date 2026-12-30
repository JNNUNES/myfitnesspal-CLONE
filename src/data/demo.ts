import { nutrientsFor, sumTotals, uniqueFoods } from '../lib/diary.ts';
import { searchFoods } from '../lib/search.ts';
import publicFoods from './foods.json' with { type: 'json' };
import type { DataSource, DatedGoal, Entry, Food, Profile, Suggested, Weight } from './types.ts';

const KEY = 'ifapp-demo';
// Na demonstração a pessoa faz os dois papéis: é o personal e também o primeiro aluno
const ME = 'demo-eu';
const STUDENTS = [{ id: ME, name: 'Você' }, { id: 'demo-aluno', name: 'Aluno de exemplo' }];

type OwnFood = Food & { search_terms: null; popular: false };
type State = {
  signedIn: boolean;
  profile: Profile | null;
  goals: DatedGoal[];
  weights: Weight[];
  foods: OwnFood[];
  entries: Entry[];
  suggestions: Suggested[];
};
const empty = (): State => ({ signedIn: false, profile: null, goals: [], weights: [], foods: [], entries: [], suggestions: [] });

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
  const suggested = (id: string) => required(state.suggestions.find((s) => s.id === id));
  const suggestionOf = (studentId: string) => state.suggestions.filter((s) => s.student_id === studentId);
  const copyFood = (id: string, grams: number) => {
    const { name, kcal_100g, carbs_100g, protein_100g, fat_100g } = required(food(id));
    const nutrients = { kcal_100g, carbs_100g, protein_100g, fat_100g };
    return { food_name: name, ...nutrients, ...nutrientsFor(nutrients, grams) };
  };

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
      [...state.entries, ...state.suggestions].forEach((e) => {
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
      state.entries.push({ ...added, suggestion_id: null, ...copyFood(added.food_id, added.grams) });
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
    async getMySuggestion() {
      return suggestionOf(ME);
    },
    async follow(day, items) {
      for (const { student_id: _, ...item } of items) {
        if (state.entries.some((e) => e.entry_date === day && e.suggestion_id === item.id)) continue;
        state.entries.push({ ...item, id: `${day}-${item.id}`, entry_date: day, suggestion_id: item.id });
      }
      save();
    },
    async getStudents() {
      return STUDENTS.map((student) => {
        const items = suggestionOf(student.id);
        return {
          ...student,
          goal_kcal: student.id === ME ? (state.goals.at(-1)?.kcal ?? null) : null,
          suggestion_kcal: items.length > 0 ? sumTotals(items).kcal : null,
        };
      });
    },
    async getSuggestion(studentId) {
      return suggestionOf(studentId);
    },
    async getSuggested(id) {
      return suggested(id);
    },
    async addSuggested(added) {
      if (state.suggestions.some((s) => s.id === added.id)) return;
      state.suggestions.push({ ...added, ...copyFood(added.food_id, added.grams) });
      save();
    },
    async updateSuggested(id, changes) {
      const current = suggested(id);
      Object.assign(current, changes, nutrientsFor(current, changes.grams));
      save();
    },
    async deleteSuggested(id) {
      state.suggestions = state.suggestions.filter((s) => s.id !== id);
      state.entries.forEach((e) => {
        if (e.suggestion_id === id) e.suggestion_id = null;
      });
      save();
    },
    async copySuggestion(from, to) {
      if (suggestionOf(to).length > 0) return;
      state.suggestions.push(...suggestionOf(from).map((s) => ({ ...s, id: `${to}-${s.id}`, student_id: to })));
      save();
    },
  };
}
