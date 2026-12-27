import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { uniqueFoods } from '../lib/diary.ts';
import type { DataSource, DatedGoal, Entry, Food } from './types.ts';

const FOOD = 'id, name, kcal_100g, carbs_100g, protein_100g, fat_100g, portion_label, portion_grams';
const DUPLICATE = '23505';

function unwrap<T>({ data, error }: { data: T | null; error: unknown }): T {
  if (error) throw error;
  return data as T;
}
function check({ error }: { error: unknown }) {
  if (error) throw error;
}

export function createSupabase(url: string, publishableKey: string): DataSource {
  const client = createClient(url, publishableKey, {
    auth: { storage: localStorage, detectSessionInUrl: Platform.OS === 'web' },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) =>
      state === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh(),
    );
  }

  return {
    onSession(listener) {
      const { data } = client.auth.onAuthStateChange((_event, session) => listener(session !== null));
      return () => data.subscription.unsubscribe();
    },
    async signUp(email, password) {
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw error;
      return data.session !== null;
    },
    async signIn(email, password) {
      check(await client.auth.signInWithPassword({ email, password }));
    },
    async signOut() {
      check(await client.auth.signOut({ scope: 'local' }));
    },
    async getGoals() {
      return unwrap<DatedGoal[]>(await client.from('goals').select('starts_on, kcal, carbs_pct, protein_pct, fat_pct'));
    },
    async saveOnboarding(profile, weightKg, goal) {
      // A meta vai por último: sem ela o app volta ao cadastro, e repetir é seguro
      check(await client.from('profiles').upsert(profile));
      check(await client.from('weight_entries').upsert({ entry_date: goal.starts_on, weight_kg: weightKg }));
      check(await client.from('goals').upsert(goal));
    },
    async searchFoods(query) {
      return unwrap<unknown>(await client.rpc('search_foods', { query }).select(FOOD)) as Food[];
    },
    async recentFoods() {
      const rows = unwrap<unknown>(
        await client.from('diary_entries').select(`foods (${FOOD})`).order('created_at', { ascending: false }).limit(50),
      ) as { foods: Food | null }[];
      return uniqueFoods(rows.map((row) => row.foods), 10);
    },
    async getFood(id) {
      return unwrap<Food>(await client.from('foods').select(FOOD).eq('id', id).single());
    },
    async getEntries(day) {
      return unwrap<Entry[]>(await client.from('diary_entries').select('*').eq('entry_date', day).order('created_at'));
    },
    async getEntry(id) {
      return unwrap<Entry>(await client.from('diary_entries').select('*').eq('id', id).single());
    },
    async addEntry(entry) {
      const { error } = await client.from('diary_entries').insert(entry);
      if (error && error.code !== DUPLICATE) throw error;
    },
    async updateEntry(id, changes) {
      check(await client.from('diary_entries').update(changes).eq('id', id));
    },
    async deleteEntry(id) {
      check(await client.from('diary_entries').delete().eq('id', id));
    },
  };
}
