import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import foods from '../src/data/foods.json' with { type: 'json' };
import { searchFoods } from '../src/lib/search.ts';

const ANA = '00000000-0000-4000-8000-00000000000a';
const BIA = '00000000-0000-4000-8000-00000000000b';
const RICE = '00000000-0000-4000-8000-0000000000f1';
const DENIED = { code: '42501' };
const CHECK = { code: '23514' };

const db = new PGlite({ extensions: { unaccent } });

/** Executa como uma pessoa logada (ou visitante, se user for null), como o Supabase faz. */
async function as(user: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}; set local search_path = diario, public, extensions`);
    return (await tx.query<Record<string, any>>(sql, params)).rows;
  });
}

const addEntry = (user: string, food: string, grams = 150, id: string = crypto.randomUUID()) =>
  as(
    user,
    `insert into diary_entries (id, entry_date, meal, food_id, grams)
     values ($1, '2026-12-27', 'lunch', $2, $3) returning *`,
    [id, food, grams],
  ).then((rows) => rows[0]);

const addFood = (user: string, name: string) =>
  as(
    user,
    `insert into foods (name, kcal_100g, carbs_100g, protein_100g, fat_100g)
     values ($1, 200, 20, 10, 5) returning *`,
    [name],
  ).then((rows) => rows[0]);

before(async () => {
  // O mínimo do ambiente do Supabase de que a migração depende
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema extensions;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth, extensions to anon, authenticated;
    insert into auth.users values ('${ANA}'), ('${BIA}');
    -- Outro app no mesmo projeto do Supabase, com uma tabela de mesmo nome
    create table public.profiles (user_id uuid primary key references auth.users (id) on delete cascade, name text);
    insert into public.profiles values ('${ANA}', 'Ana no outro app'), ('${BIA}', 'Bia no outro app');
  `);
  const dir = new URL('../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(file, dir), 'utf8'));
  await db.exec(`
    insert into diario.foods (id, owner_id, source, source_ref, name, kcal_100g, carbs_100g, protein_100g, fat_100g) values
      ('${RICE}', null, 'taco', 'teste', 'Zzz de teste', 128, 28.1, 2.5, 0.2);
  `);
});

test('o banco copia os nutrientes e calcula o total pela quantidade', async () => {
  const entry = await addEntry(ANA, RICE, 150);
  assert.equal(entry.food_name, 'Zzz de teste');
  assert.equal(Number(entry.kcal), 192);
  assert.equal(Number(entry.carbs_g), 42.15);
});

test('mudar a quantidade recalcula o total', async () => {
  const { id } = await addEntry(ANA, RICE, 100);
  const [entry] = await as(ANA, `update diary_entries set grams = 200 where id = $1 returning kcal`, [id]);
  assert.equal(Number(entry.kcal), 256);
});

test('o app não consegue gravar calorias diferentes das do alimento', async () => {
  await assert.rejects(as(ANA, `update diary_entries set kcal_100g = 1`), DENIED);
  await assert.rejects(
    as(ANA, `insert into diary_entries (entry_date, meal, food_id, grams, kcal_100g) values ('2026-12-27', 'lunch', $1, 1, 1)`, [RICE]),
    DENIED,
  );
});

test('salvar duas vezes com o mesmo id não duplica', async () => {
  const id = crypto.randomUUID();
  await addEntry(ANA, RICE, 100, id);
  await assert.rejects(addEntry(ANA, RICE, 100, id), { code: '23505' });
});

test('editar ou excluir o alimento não altera registros antigos', async () => {
  const food = await addFood(ANA, 'Bolo da casa');
  const entry = await addEntry(ANA, food.id, 100);
  await as(ANA, `update foods set kcal_100g = 900 where id = $1`, [food.id]);
  await as(ANA, `delete from foods where id = $1`, [food.id]);
  const [after] = await as(ANA, `select * from diary_entries where id = $1`, [entry.id]);
  assert.deepEqual([after.food_id, after.food_name, Number(after.kcal)], [null, 'Bolo da casa', 200]);
});

// Os comandos abaixo são os que a biblioteca do Supabase envia ao usar upsert
test('salvar o alimento próprio de novo corrige em vez de duplicar, e não alcança o de outra pessoa', async () => {
  const id = crypto.randomUUID();
  const save = (user: string, name: string) =>
    as(
      user,
      `insert into foods (id, name, kcal_100g, carbs_100g, protein_100g, fat_100g) values ($1, $2, 200, 20, 10, 5)
       on conflict (id) do update set id = excluded.id, name = excluded.name returning name, source, owner_id`,
      [id, name],
    );
  await save(ANA, 'Torta');
  assert.deepEqual(await save(ANA, 'Torta de frango'), [{ name: 'Torta de frango', source: 'user', owner_id: ANA }]);
  await assert.rejects(save(BIA, 'Invadida'), DENIED);
});

test('salvar o peso do mesmo dia de novo substitui', async () => {
  const save = (kg: number) =>
    as(
      ANA,
      `insert into weight_entries (entry_date, weight_kg) values ('2026-11-01', $1)
       on conflict (user_id, entry_date) do update set entry_date = excluded.entry_date, weight_kg = excluded.weight_kg`,
      [kg],
    );
  await save(70);
  await save(69.5);
  const rows = await as(ANA, `select weight_kg from weight_entries where entry_date = '2026-11-01'`);
  assert.deepEqual(rows.map((r) => Number(r.weight_kg)), [69.5]);
});

test('uma pessoa não lê, altera nem exclui dados de outra', async () => {
  await addEntry(ANA, RICE);
  await addFood(ANA, 'Segredo da Ana');
  await as(ANA, `insert into weight_entries (entry_date, weight_kg) values ('2026-12-01', 70)`);
  await as(ANA, `insert into goals (starts_on, kcal, carbs_pct, protein_pct, fat_pct) values ('2026-12-01', 2000, 50, 20, 30)`);
  await as(ANA, `insert into profiles (birth_date, sex, height_cm, activity_level, objective, consent_version)
                 values ('1990-01-01', 'female', 165, 'light', 'lose', 'v1')`);
  for (const table of ['diary_entries', 'weight_entries', 'goals', 'profiles']) {
    assert.ok((await as(ANA, `select * from ${table}`)).length > 0, `${table}: a dona vê`);
    assert.equal((await as(BIA, `select * from ${table}`)).length, 0, `${table}: outra pessoa não vê`);
  }
  assert.equal((await as(BIA, `select * from search_foods('segredo')`)).length, 0);
  assert.equal((await as(BIA, `delete from diary_entries returning id`)).length, 0);
  assert.equal((await as(BIA, `update weight_entries set weight_kg = 99 returning 1`)).length, 0);
});

test('uma pessoa não grava em nome de outra nem usa alimento alheio', async () => {
  await assert.rejects(
    as(BIA, `insert into weight_entries (user_id, entry_date, weight_kg) values ($1, '2026-12-02', 70)`, [ANA]),
    DENIED,
  );
  const food = await addFood(ANA, 'Só da Ana');
  await assert.rejects(addEntry(BIA, food.id), { code: '23503' });
});

test('ninguém altera, exclui ou cria alimentos públicos pelo app', async () => {
  assert.equal((await as(ANA, `update foods set kcal_100g = 1 where id = $1 returning 1`, [RICE])).length, 0);
  assert.equal((await as(ANA, `delete from foods where id = $1 returning 1`, [RICE])).length, 0);
  await assert.rejects(
    as(ANA, `insert into foods (owner_id, source, name, kcal_100g, carbs_100g, protein_100g, fat_100g) values (null, 'taco', 'x', 1, 1, 1, 1)`),
    DENIED,
  );
});

test('visitante sem login não acessa nada', async () => {
  for (const table of ['profiles', 'goals', 'foods', 'diary_entries', 'weight_entries']) {
    await assert.rejects(as(null, `select * from diario.${table}`), DENIED, table);
  }
  await assert.rejects(as(null, `select * from diario.search_foods('arroz')`), DENIED);
  await assert.rejects(as(null, `select diario.delete_account()`), DENIED);
});

test('a busca do banco devolve o mesmo que a do modo de demonstração', async () => {
  const queries = readFileSync(new URL('./buscas.txt', import.meta.url), 'utf8').trim().split(/\r?\n/);
  for (const query of [...queries, ' COZIDO  feijao ', 'castanha-de-caju', '100%', 'de', '']) {
    const found = (await as(BIA, `select name from search_foods($1)`, [query])).map((r) => r.name);
    assert.deepEqual(found, searchFoods(foods, query).map((f) => f.name), query);
  }
});

test('os alimentos da própria pessoa vêm antes dos públicos', async () => {
  await addFood(ANA, 'Pudim com arroz');
  const [first] = await as(ANA, `select name from search_foods('arroz')`);
  assert.equal(first.name, 'Pudim com arroz');
});

test('repetir a carga atualiza os alimentos sem duplicar nem trocar o id', async () => {
  const snapshot = async () => (await db.query(`select id, name, kcal_100g from diario.foods where source <> 'user' order by id`)).rows;
  const before = await snapshot();
  await db.exec(`update diario.foods set kcal_100g = 1 where source_ref = '3'`);
  await db.exec(readFileSync(new URL('../supabase/migrations/20261227000100_alimentos.sql', import.meta.url), 'utf8'));
  assert.deepEqual(await snapshot(), before);
  assert.equal(before.length, foods.length + 1);
});

test('o banco recusa menor de idade, meta baixa demais e macros que não somam 100%', async () => {
  const profile = `insert into profiles (birth_date, sex, height_cm, activity_level, objective, consent_version)
                   values (current_date - interval '17 years', 'male', 170, 'light', 'lose', 'v1')`;
  const goal = `insert into goals (starts_on, kcal, carbs_pct, protein_pct, fat_pct) values ('2026-12-27', $1, $2, 20, 30)`;
  await assert.rejects(as(BIA, profile), CHECK);
  await assert.rejects(as(BIA, goal, [1199, 50]), CHECK);
  await assert.rejects(as(BIA, goal, [2000, 40]), CHECK);
});

test('excluir a conta apaga só os dados da pessoa neste app, sem tirar o acesso dela ao outro', async () => {
  await as(BIA, `insert into weight_entries (entry_date, weight_kg) values ('2026-12-03', 60)`);
  await as(BIA, `insert into goals (starts_on, kcal, carbs_pct, protein_pct, fat_pct) values ('2026-12-03', 2000, 50, 20, 30)`);
  await as(BIA, `insert into profiles (birth_date, sex, height_cm, activity_level, objective, consent_version)
                 values ('1990-01-01', 'female', 165, 'light', 'lose', 'v1')`);
  const bolo = await addFood(BIA, 'Bolo da Bia');
  await addEntry(BIA, bolo.id);
  await as(BIA, `select delete_account()`);
  for (const table of ['diary_entries', 'weight_entries', 'goals', 'profiles', 'foods']) {
    const owner = table === 'foods' ? 'owner_id' : 'user_id';
    const { rows } = await db.query(`select 1 from diario.${table} where ${owner} = $1`, [BIA]);
    assert.equal(rows.length, 0, table);
  }
  assert.ok((await as(ANA, `select * from weight_entries`)).length > 0);
  assert.equal((await db.query(`select 1 from auth.users where id = $1`, [BIA])).rows.length, 1);
});

test('nada muda no outro app: só a tabela dele continua em public, com os mesmos dados', async () => {
  const { rows } = await db.query(`select tablename from pg_tables where schemaname = 'public'`);
  assert.deepEqual(rows, [{ tablename: 'profiles' }]);
  const { rows: functions } = await db.query(
    `select proname from pg_proc where pronamespace = 'public'::regnamespace`,
  );
  assert.deepEqual(functions, []);
  const { rows: names } = await db.query(`select name from public.profiles order by name`);
  assert.deepEqual(names, [{ name: 'Ana no outro app' }, { name: 'Bia no outro app' }]);
});
