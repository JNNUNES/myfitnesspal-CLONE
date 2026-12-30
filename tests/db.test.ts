import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import foods from '../src/data/foods.json' with { type: 'json' };
import { searchFoods } from '../src/lib/search.ts';

const ANA = '00000000-0000-4000-8000-00000000000a';
const BIA = '00000000-0000-4000-8000-00000000000b';
const PERSONAL = '00000000-0000-4000-8000-0000000000c1';
const OUTRO_PERSONAL = '00000000-0000-4000-8000-0000000000c2';
const ALUNO = '00000000-0000-4000-8000-0000000000d1';
const ALUNA = '00000000-0000-4000-8000-0000000000d2';
const EX_ALUNO = '00000000-0000-4000-8000-0000000000d3';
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
    insert into auth.users values ('${ANA}'), ('${BIA}'), ('${PERSONAL}'), ('${OUTRO_PERSONAL}'), ('${ALUNO}'), ('${ALUNA}'), ('${EX_ALUNO}');
    -- Outro app no mesmo projeto do Supabase: é dele o vínculo entre personal e aluno
    create table public.profiles (id uuid primary key references auth.users (id) on delete cascade, name text not null default '');
    insert into public.profiles values ('${ANA}', 'Ana no outro app'), ('${BIA}', 'Bia no outro app'),
      ('${PERSONAL}', 'Personal'), ('${ALUNO}', 'Aluno'), ('${ALUNA}', 'Aluna'), ('${EX_ALUNO}', 'Ex-aluno');
    create table public.trainer_students (org_id uuid, trainer_id uuid, student_id uuid, status text, primary key (org_id, trainer_id, student_id));
    insert into public.trainer_students values
      (gen_random_uuid(), '${PERSONAL}', '${ALUNO}', 'active'),
      (gen_random_uuid(), '${PERSONAL}', '${ALUNO}', 'active'),
      (gen_random_uuid(), '${PERSONAL}', '${ALUNA}', 'active'),
      (gen_random_uuid(), '${PERSONAL}', '${EX_ALUNO}', 'ended');
    alter table public.trainer_students enable row level security;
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
  for (const table of ['profiles', 'goals', 'foods', 'diary_entries', 'weight_entries', 'suggestion_items']) {
    await assert.rejects(as(null, `select * from diario.${table}`), DENIED, table);
  }
  await assert.rejects(as(null, `select * from diario.search_foods('arroz')`), DENIED);
  await assert.rejects(as(null, `select diario.delete_account()`), DENIED);
  await assert.rejects(as(null, `select * from diario.my_students()`), DENIED);
  await assert.rejects(as(null, `select diario.copy_suggestion($1, $2)`, [ALUNO, ALUNA]), DENIED);
  await assert.rejects(as(null, `select diario.linked($1, $2)`, [PERSONAL, ALUNO]), DENIED);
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

test('nada muda no outro app: só as tabelas dele continuam em public, com os mesmos dados', async () => {
  const { rows } = await db.query(`select tablename from pg_tables where schemaname = 'public' order by 1`);
  assert.deepEqual(rows, [{ tablename: 'profiles' }, { tablename: 'trainer_students' }]);
  const { rows: functions } = await db.query(
    `select proname from pg_proc where pronamespace = 'public'::regnamespace`,
  );
  assert.deepEqual(functions, []);
  // Uma dependência daqui impediria o outro app de mudar as próprias tabelas
  const { rows: links } = await db.query(
    `select conname from pg_constraint where connamespace = 'diario'::regnamespace and confrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace)`,
  );
  assert.deepEqual(links, []);
  await db.exec(`begin; drop table public.trainer_students; rollback`);
  const { rows: names } = await db.query(`select name from public.profiles where name like '%outro app' order by name`);
  assert.deepEqual(names, [{ name: 'Ana no outro app' }, { name: 'Bia no outro app' }]);
});

// Sugestão do personal --------------------------------------------------------
const suggest = (trainer: string, student: string, food: string = RICE, grams = 100) =>
  as(trainer, `insert into suggestion_items (student_id, meal, food_id, grams) values ($1, 'lunch', $2, $3) returning *`, [
    student,
    food,
    grams,
  ]).then((rows) => rows[0]);

// O comando é o que a biblioteca do Supabase envia ao usar upsert com ignoreDuplicates
const follow = (user: string, item: Record<string, any>, day = '2026-12-30', grams = 100) =>
  as(
    user,
    `insert into diary_entries (entry_date, meal, grams, suggestion_id) values ($1, 'lunch', $2, $3)
     on conflict (user_id, entry_date, suggestion_id) do nothing returning *`,
    [day, grams, item.id],
  );

const clearSuggestions = () => db.exec(`delete from diario.suggestion_items; delete from diario.diary_entries where user_id in ('${ALUNO}', '${ALUNA}')`);

test('o personal monta a sugestão do próprio aluno, e só esse aluno a vê', async () => {
  await clearSuggestions();
  const item = await suggest(PERSONAL, ALUNO, RICE, 150);
  assert.deepEqual([item.food_name, Number(item.kcal)], ['Zzz de teste', 192]);
  const ids = async (user: string) => (await as(user, `select id from suggestion_items`)).map((r) => r.id);
  assert.deepEqual(await ids(PERSONAL), [item.id]);
  assert.deepEqual(await ids(ALUNO), [item.id]);
  for (const other of [ALUNA, OUTRO_PERSONAL, EX_ALUNO, ANA]) assert.deepEqual(await ids(other), []);
});

test('ninguém cria sugestão para quem não é seu aluno ativo, nem em nome de outro personal', async () => {
  await assert.rejects(suggest(OUTRO_PERSONAL, ALUNO), DENIED);
  await assert.rejects(suggest(PERSONAL, EX_ALUNO), DENIED);
  await assert.rejects(suggest(ALUNO, PERSONAL), DENIED);
  await assert.rejects(suggest(ALUNO, ALUNO), DENIED);
  await assert.rejects(
    as(ALUNO, `insert into suggestion_items (trainer_id, student_id, meal, food_id, grams) values ($1, $2, 'lunch', $3, 1)`, [PERSONAL, ALUNO, RICE]),
    DENIED,
  );
});

test('o aluno não altera a sugestão, e o personal só muda quantidade e refeição', async () => {
  await clearSuggestions();
  const item = await suggest(PERSONAL, ALUNO);
  assert.equal((await as(ALUNO, `update suggestion_items set grams = 1 returning 1`)).length, 0);
  assert.equal((await as(ALUNO, `delete from suggestion_items returning 1`)).length, 0);
  const [changed] = await as(PERSONAL, `update suggestion_items set grams = 200, meal = 'dinner' where id = $1 returning kcal`, [item.id]);
  assert.equal(Number(changed.kcal), 256);
  await assert.rejects(as(PERSONAL, `update suggestion_items set student_id = $1`, [ALUNA]), DENIED);
  await assert.rejects(as(PERSONAL, `update suggestion_items set kcal_100g = 1`), DENIED);
});

test('seguir a sugestão registra no diário uma vez por dia, com os valores do personal', async () => {
  await clearSuggestions();
  const own = await addFood(PERSONAL, 'Whey do personal');
  const item = await suggest(PERSONAL, ALUNO, own.id, 30);
  const [entry] = await follow(ALUNO, item, '2026-12-30', 30);
  assert.deepEqual([entry.food_name, Number(entry.kcal), entry.user_id], ['Whey do personal', 60, ALUNO]);
  assert.equal((await follow(ALUNO, item)).length, 0, 'tocar de novo não duplica');
  assert.equal((await follow(ALUNO, item, '2026-12-31')).length, 1, 'no dia seguinte vale de novo');
  assert.equal((await as(ALUNO, `select * from foods where id = $1`, [own.id])).length, 0, 'o alimento do personal continua só dele');
  // Mudar ou apagar a sugestão preserva o que o aluno já registrou
  await as(PERSONAL, `delete from suggestion_items where id = $1`, [item.id]);
  const rows = await as(ALUNO, `select food_name, kcal, suggestion_id from diary_entries order by entry_date`);
  assert.deepEqual(rows.map((r) => [r.food_name, Number(r.kcal), r.suggestion_id]), [
    ['Whey do personal', 60, null],
    ['Whey do personal', 200, null],
  ]);
});

test('ninguém registra a sugestão feita para outra pessoa', async () => {
  await clearSuggestions();
  const item = await suggest(PERSONAL, ALUNO);
  for (const user of [ALUNA, PERSONAL, ANA]) await assert.rejects(follow(user, item), { code: '23503' });
});

test('o personal não vê o diário nem o peso do aluno, só o nome e a meta', async () => {
  await clearSuggestions();
  await addEntry(ALUNO, RICE);
  await as(ALUNO, `insert into weight_entries (entry_date, weight_kg) values ('2026-12-01', 80)`);
  await as(ALUNO, `insert into goals (starts_on, kcal, carbs_pct, protein_pct, fat_pct) values ('2020-01-01', 1800, 50, 20, 30), ('2021-01-01', 2100, 50, 20, 30)`);
  await suggest(PERSONAL, ALUNO, RICE, 100);
  await suggest(PERSONAL, ALUNO, RICE, 100);
  for (const table of ['diary_entries', 'weight_entries', 'goals', 'profiles']) {
    assert.equal((await as(PERSONAL, `select * from ${table} where user_id = $1`, [ALUNO])).length, 0, table);
  }
  const students = await as(PERSONAL, `select * from my_students()`);
  assert.deepEqual(
    students.map((s) => ({ ...s, suggestion_kcal: s.suggestion_kcal && Number(s.suggestion_kcal) })),
    [
      { id: ALUNA, name: 'Aluna', goal_kcal: null, suggestion_kcal: null },
      { id: ALUNO, name: 'Aluno', goal_kcal: 2100, suggestion_kcal: 256 },
    ],
  );
  for (const user of [OUTRO_PERSONAL, ALUNO, ANA]) assert.deepEqual(await as(user, `select * from my_students()`), []);
});

test('copiar a sugestão só vale entre os próprios alunos e nunca mistura com uma que já existe', async () => {
  await clearSuggestions();
  const own = await addFood(PERSONAL, 'Panqueca');
  await suggest(PERSONAL, ALUNO, own.id, 50);
  await suggest(PERSONAL, ALUNO, RICE, 100);
  await as(PERSONAL, `delete from foods where id = $1`, [own.id]);
  const copy = (user: string, from: string, to: string) => as(user, `select copy_suggestion($1, $2)`, [from, to]);
  const items = async (student: string) =>
    (await db.query<any>(`select food_name, kcal, trainer_id from diario.suggestion_items where student_id = $1 order by created_at`, [student])).rows.map(
      (r) => [r.food_name, Number(r.kcal), r.trainer_id],
    );
  await copy(OUTRO_PERSONAL, ALUNO, ALUNA);
  await copy(ALUNA, ALUNO, ALUNA);
  await copy(PERSONAL, ALUNO, EX_ALUNO);
  assert.deepEqual([await items(ALUNA), await items(EX_ALUNO)], [[], []]);
  const expected = [['Panqueca', 100, PERSONAL], ['Zzz de teste', 128, PERSONAL]];
  await copy(PERSONAL, ALUNO, ALUNA);
  await copy(PERSONAL, ALUNO, ALUNA);
  assert.deepEqual(await items(ALUNA), expected);
});

test('quando o vínculo termina, a sugestão some para os dois e o diário do aluno fica', async () => {
  await clearSuggestions();
  const item = await suggest(PERSONAL, ALUNO);
  await follow(ALUNO, item);
  await db.query(`update public.trainer_students set status = 'ended' where student_id = $1`, [ALUNO]);
  assert.equal((await as(ALUNO, `select * from suggestion_items`)).length, 0);
  assert.equal((await as(PERSONAL, `select * from suggestion_items`)).length, 0);
  await assert.rejects(follow(ALUNO, item, '2026-12-31'), { code: '23503' });
  assert.equal((await as(ALUNO, `select * from diary_entries`)).length, 1);
  await db.query(`update public.trainer_students set status = 'active' where student_id = $1`, [ALUNO]);
});

test('ninguém consulta o vínculo de outras pessoas', async () => {
  const linked = async (user: string) => (await as(user, `select linked($1, $2) as v`, [PERSONAL, ALUNO]))[0].v;
  assert.deepEqual([await linked(PERSONAL), await linked(ALUNO), await linked(ANA)], [true, true, false]);
});

test('excluir os dados apaga também as sugestões recebidas e as criadas', async () => {
  await clearSuggestions();
  const item = await suggest(PERSONAL, ALUNO);
  await follow(ALUNO, item);
  await suggest(PERSONAL, ALUNA);
  const count = async () => (await db.query(`select 1 from diario.suggestion_items`)).rows.length;
  await as(ALUNO, `select delete_account()`);
  assert.equal(await count(), 1);
  await as(PERSONAL, `select delete_account()`);
  assert.equal(await count(), 0);
});
