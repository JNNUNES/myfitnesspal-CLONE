import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createDemo } from '../src/data/demo.ts';
import type { DataSource } from '../src/data/types.ts';
import { goalFor, nutrientsFor, sumTotals, uniqueFoods } from '../src/lib/diary.ts';

const goal = (starts_on: string, kcal: number) => ({ starts_on, kcal, carbs_pct: 50, protein_pct: 20, fat_pct: 30 });
const DAY = '2026-12-27';

test('usa a meta que valia no dia, e a primeira para dias anteriores a ela', () => {
  const goals = [goal('2026-12-20', 1800), goal('2026-12-01', 2000)];
  assert.equal(goalFor(goals, '2026-12-19')?.kcal, 2000);
  assert.equal(goalFor(goals, '2026-12-20')?.kcal, 1800);
  assert.equal(goalFor(goals, '2026-11-01')?.kcal, 2000);
  assert.equal(goalFor([], DAY), null);
});

test('calcula os nutrientes da quantidade como o banco: duas casas', () => {
  const rice = { kcal_100g: 128, carbs_100g: 28.1, protein_100g: 2.5, fat_100g: 0.2 };
  assert.deepEqual(nutrientsFor(rice, 150), { kcal: 192, carbs_g: 42.15, protein_g: 3.75, fat_g: 0.3 });
});

test('soma o dia, inclusive vazio', () => {
  assert.deepEqual(sumTotals([]), { kcal: 0, carbs_g: 0, protein_g: 0, fat_g: 0 });
  const e = { kcal: 100, carbs_g: 10, protein_g: 5, fat_g: 1 };
  assert.deepEqual(sumTotals([e, e]), { kcal: 200, carbs_g: 20, protein_g: 10, fat_g: 2 });
});

test('recentes não repetem alimento e ignoram os excluídos', () => {
  assert.deepEqual(uniqueFoods([{ id: 'a' }, null, { id: 'b' }, { id: 'a' }], 10), [{ id: 'a' }, { id: 'b' }]);
  assert.deepEqual(uniqueFoods([{ id: 'a' }, { id: 'b' }], 1), [{ id: 'a' }]);
});

// Modo demonstração: precisa se comportar como o banco testado em db.test.ts
let stored: Map<string, string>;
let demo: DataSource;
const open = () =>
  createDemo({ getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => void stored.set(k, v) });
beforeEach(() => {
  stored = new Map();
  demo = open();
});

test('demonstração: busca ignora acentos e ordem das palavras', async () => {
  assert.ok((await demo.searchFoods('FEIJAO cozido')).some((f) => f.name.startsWith('Feijão')));
  assert.deepEqual(await demo.searchFoods('xyz'), []);
});

test('demonstração: registra, corrige e exclui, e continua lá ao reabrir', async () => {
  const [food] = await demo.searchFoods('arroz');
  const entry = { id: 'e1', entry_date: DAY, meal: 'lunch', food_id: food.id, grams: 100 } as const;
  await demo.addEntry(entry);
  await demo.addEntry(entry);
  demo = open();
  assert.equal((await demo.getEntries(DAY)).length, 1);
  assert.equal((await demo.getEntries('2026-12-26')).length, 0);
  await demo.updateEntry('e1', { grams: 200, meal: 'dinner' });
  const changed = await demo.getEntry('e1');
  assert.deepEqual([changed.kcal, changed.meal], [food.kcal_100g * 2, 'dinner']);
  assert.deepEqual((await demo.recentFoods()).map((f) => f.id), [food.id]);
  await demo.deleteEntry('e1');
  assert.deepEqual(await demo.getEntries(DAY), []);
});

test('demonstração: avisa ao entrar e sair', async () => {
  const seen: boolean[] = [];
  const stop = demo.onSession((s) => seen.push(s));
  await demo.signIn('', '');
  await demo.signOut();
  stop();
  await demo.signIn('', '');
  assert.deepEqual(seen, [false, true, false]);
});
