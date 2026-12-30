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

const profile = {
  birth_date: '1990-01-01', sex: 'female', height_cm: 165, activity_level: 'light', objective: 'lose', consent_version: 'v1',
} as const;

test('demonstração: guarda perfil, meta e peso inicial, e a mudança de meta sem peso novo não cria registro', async () => {
  assert.equal(await demo.getProfile(), null);
  await demo.saveOnboarding(profile, 70, goal('2026-12-01', 1800));
  await demo.saveOnboarding({ ...profile, objective: 'maintain' }, null, goal(DAY, 2000));
  demo = open();
  assert.equal((await demo.getProfile())?.objective, 'maintain');
  assert.deepEqual(await demo.getWeights(), [{ entry_date: '2026-12-01', weight_kg: 70 }]);
  assert.equal((await demo.getGoals()).length, 2);
});

test('demonstração: um peso por dia, em ordem de data', async () => {
  await demo.saveWeight({ entry_date: DAY, weight_kg: 72 });
  await demo.saveWeight({ entry_date: '2026-12-01', weight_kg: 74 });
  await demo.saveWeight({ entry_date: DAY, weight_kg: 71 });
  assert.deepEqual((await demo.getWeights()).map((w) => w.weight_kg), [74, 71]);
  await demo.deleteWeight(DAY);
  assert.deepEqual((await demo.getWeights()).map((w) => w.weight_kg), [74]);
});

const cake = {
  id: 'bolo', name: 'Arroz doce da vó', kcal_100g: 200, carbs_100g: 40, protein_100g: 4, fat_100g: 3,
  portion_label: '1 pote', portion_grams: 120,
};

test('demonstração: alimento próprio aparece primeiro, pode ser corrigido e excluído sem mudar o diário', async () => {
  await demo.saveFood(cake);
  await demo.saveFood(cake);
  demo = open();
  const found = (await demo.searchFoods('arroz')).filter((f) => f.source === 'user');
  assert.equal(found.length, 1);
  assert.equal((await demo.searchFoods('arroz'))[0].id, 'bolo');

  await demo.addEntry({ id: 'e1', entry_date: DAY, meal: 'lunch', food_id: 'bolo', grams: 100 });
  await demo.saveFood({ ...cake, kcal_100g: 250 });
  assert.equal((await demo.getFood('bolo')).kcal_100g, 250);
  await demo.deleteFood('bolo');
  await assert.rejects(demo.getFood('bolo'));
  const entry = await demo.getEntry('e1');
  assert.deepEqual([entry.food_id, entry.food_name, entry.kcal], [null, cake.name, 200]);
  assert.deepEqual(await demo.recentFoods(), []);
});

test('demonstração: não altera nem exclui alimento público', async () => {
  const [rice] = await demo.searchFoods('arroz');
  await demo.deleteFood(rice.id);
  assert.deepEqual(await demo.getFood(rice.id), rice);
});

test('demonstração: excluir a conta apaga tudo e sai', async () => {
  const seen: boolean[] = [];
  await demo.signIn('', '');
  await demo.saveOnboarding(profile, 70, goal(DAY, 1800));
  await demo.saveFood(cake);
  demo.onSession((s) => seen.push(s));
  await demo.deleteAccount();
  demo = open();
  assert.deepEqual(seen, [true, false]);
  assert.deepEqual([await demo.getGoals(), await demo.getWeights(), await demo.getProfile()], [[], [], null]);
  await assert.rejects(demo.getFood('bolo'));
});

test('demonstração: abre dados salvos por uma versão anterior', async () => {
  stored.set('ifapp-demo', JSON.stringify({ signedIn: true, goals: [goal(DAY, 1800)], entries: [] }));
  demo = open();
  assert.deepEqual([await demo.getWeights(), await demo.getProfile()], [[], null]);
  assert.equal((await demo.getGoals()).length, 1);
});

test('demonstração: o personal monta, copia e corrige a sugestão, e o aluno registra sem duplicar', async () => {
  const [me, other] = await demo.getStudents();
  const [food] = await demo.searchFoods('arroz');
  await demo.addSuggested({ id: 's1', student_id: me.id, meal: 'lunch', food_id: food.id, grams: 100 });
  await demo.addSuggested({ id: 's2', student_id: me.id, meal: 'dinner', food_id: food.id, grams: 50 });
  await demo.updateSuggested('s1', { grams: 200, meal: 'lunch' });
  demo = open();
  const items = await demo.getMySuggestion();
  assert.deepEqual(items.map((i) => [i.id, i.kcal]), [['s1', food.kcal_100g * 2], ['s2', food.kcal_100g / 2]]);

  await demo.follow(DAY, [items[0]]);
  await demo.follow(DAY, items);
  const entries = await demo.getEntries(DAY);
  assert.deepEqual(entries.map((e) => [e.suggestion_id, e.kcal, e.meal]), [['s1', food.kcal_100g * 2, 'lunch'], ['s2', food.kcal_100g / 2, 'dinner']]);

  await demo.copySuggestion(me.id, other.id);
  await demo.copySuggestion(me.id, other.id);
  assert.equal((await demo.getSuggestion(other.id)).length, 2);
  assert.equal((await demo.getStudents())[1].suggestion_kcal, food.kcal_100g * 2.5);

  await demo.deleteSuggested('s1');
  assert.deepEqual((await demo.getSuggestion(me.id)).map((i) => i.id), ['s2']);
  assert.deepEqual((await demo.getEntries(DAY)).map((e) => e.suggestion_id), [null, 's2']);
});
