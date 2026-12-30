import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { uniqueFoods } from '../lib/diary.ts';
import type { DataSource, DatedGoal, Entry, Food, Profile, Student, Suggested, Weight } from './types.ts';

const FOOD = 'id, source, name, kcal_100g, carbs_100g, protein_100g, fat_100g, portion_label, portion_grams';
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
    db: { schema: 'diario' },
    auth: { storage: localStorage, detectSessionInUrl: Platform.OS === 'web' },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) =>
      state === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh(),
    );
  }

  const userId = async () => {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session?.user.id ?? '';
  };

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
    async deleteAccount() {
      check(await client.rpc('delete_account'));
      check(await client.auth.signOut({ scope: 'local' }));
    },
    async getGoals() {
      return unwrap<DatedGoal[]>(await client.from('goals').select('starts_on, kcal, carbs_pct, protein_pct, fat_pct'));
    },
    async getProfile() {
      return unwrap<Profile | null>(
        await client.from('profiles').select('birth_date, sex, height_cm, activity_level, objective, consent_version').maybeSingle(),
      );
    },
    async saveOnboarding(profile, weightKg, goal) {
      // A meta vai por último: sem ela o app volta ao cadastro, e repetir é seguro
      check(await client.from('profiles').upsert(profile));
      if (weightKg !== null) check(await client.from('weight_entries').upsert({ entry_date: goal.starts_on, weight_kg: weightKg }));
      check(await client.from('goals').upsert(goal));
    },
    async getWeights() {
      // shortcut: o Supabase devolve até 1.000 linhas, paginar quando alguém passar disso
      return unwrap<Weight[]>(
        await client.from('weight_entries').select('entry_date, weight_kg').order('entry_date', { ascending: false }),
      ).reverse();
    },
    async saveWeight(weight) {
      check(await client.from('weight_entries').upsert(weight));
    },
    async deleteWeight(day) {
      check(await client.from('weight_entries').delete().eq('entry_date', day));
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
    async saveFood(food) {
      check(await client.from('foods').upsert(food));
    },
    async deleteFood(id) {
      check(await client.from('foods').delete().eq('id', id));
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
    async getMySuggestion() {
      // Quem é personal também enxerga as que montou, por isso o filtro
      return unwrap<Suggested[]>(
        await client.from('suggestion_items').select('*').eq('student_id', await userId()).order('created_at'),
      );
    },
    async follow(day, items) {
      check(
        await client.from('diary_entries').upsert(
          items.map(({ id, meal, grams }) => ({ entry_date: day, meal, grams, suggestion_id: id })),
          { onConflict: 'user_id,entry_date,suggestion_id', ignoreDuplicates: true },
        ),
      );
    },
    async getStudents() {
      return unwrap<Student[]>(await client.rpc('my_students'));
    },
    async getSuggestion(studentId) {
      return unwrap<Suggested[]>(
        await client.from('suggestion_items').select('*').eq('student_id', studentId).eq('trainer_id', await userId()).order('created_at'),
      );
    },
    async getSuggested(id) {
      return unwrap<Suggested>(await client.from('suggestion_items').select('*').eq('id', id).single());
    },
    async addSuggested(item) {
      const { error } = await client.from('suggestion_items').insert(item);
      if (error && error.code !== DUPLICATE) throw error;
    },
    async updateSuggested(id, changes) {
      check(await client.from('suggestion_items').update(changes).eq('id', id));
    },
    async deleteSuggested(id) {
      check(await client.from('suggestion_items').delete().eq('id', id));
    },
    async copySuggestion(fromStudentId, toStudentId) {
      check(await client.rpc('copy_suggestion', { from_student: fromStudentId, to_student: toStudentId }));
    },
  };
}
