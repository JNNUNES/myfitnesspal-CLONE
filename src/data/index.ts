import 'expo-sqlite/localStorage/install';
import { createDemo } from './demo.ts';
import { createSupabase } from './supabase.ts';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Sem as variáveis do Supabase, o app roda em modo demonstração. */
export const isDemo = !url || !key;
export const data = isDemo ? createDemo(localStorage) : createSupabase(url!, key!);
