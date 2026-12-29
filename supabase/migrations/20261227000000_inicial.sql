-- Banco inicial do diário alimentar.
-- Regra geral: cada pessoa só lê e altera os próprios dados. Visitante sem login não acessa nada.

-- Área própria: o projeto do Supabase é dividido com outro app, que usa public
create schema diario;
grant usage on schema diario to authenticated;

create extension if not exists unaccent with schema extensions;

-- Perfil -------------------------------------------------------------------
create table diario.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- current_date é seguro aqui: quem já tem 18 anos continua tendo
  birth_date date not null check (birth_date > '1900-01-01' and birth_date <= current_date - interval '18 years'),
  sex text not null check (sex in ('female', 'male')),
  height_cm smallint not null check (height_cm between 100 and 250),
  activity_level text not null check (activity_level in ('sedentary', 'light', 'moderate', 'high')),
  objective text not null check (objective in ('lose', 'maintain', 'gain')),
  -- Consentimento para tratar dados de saúde (LGPD)
  consent_version text not null,
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Metas: a meta de um dia é a de maior starts_on que não passe daquele dia ---
create table diario.goals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  starts_on date not null,
  kcal smallint not null check (kcal between 1200 and 10000),
  carbs_pct smallint not null check (carbs_pct between 0 and 100),
  protein_pct smallint not null check (protein_pct between 0 and 100),
  fat_pct smallint not null check (fat_pct between 0 and 100),
  created_at timestamptz not null default now(),
  primary key (user_id, starts_on),
  constraint macros_somam_100 check (carbs_pct + protein_pct + fat_pct = 100)
);

-- Alimentos: owner_id vazio = base pública ----------------------------------
create table diario.foods (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid default auth.uid() references auth.users (id) on delete cascade,
  source text not null default 'user' check (source in ('user', 'taco', 'usda')),
  source_ref text,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  kcal_100g numeric(6, 2) not null check (kcal_100g between 0 and 910),
  carbs_100g numeric(5, 2) not null check (carbs_100g between 0 and 100),
  protein_100g numeric(5, 2) not null check (protein_100g between 0 and 100),
  fat_100g numeric(5, 2) not null check (fat_100g between 0 and 100),
  -- Medida caseira opcional, por exemplo "1 fatia" = 25 g
  portion_label text check (char_length(btrim(portion_label)) between 1 and 60),
  portion_grams numeric(7, 2) check (portion_grams > 0 and portion_grams <= 10000),
  -- Só para a busca: outros nomes do alimento e destaque dos mais comuns
  search_terms text check (char_length(search_terms) <= 200),
  popular boolean not null default false,
  created_at timestamptz not null default now(),
  constraint dono_so_em_alimento_proprio check ((source = 'user') = (owner_id is not null)),
  constraint medida_completa check ((portion_label is null) = (portion_grams is null)),
  unique (source, source_ref)
);
create index foods_owner_id_idx on diario.foods (owner_id);

-- Diário --------------------------------------------------------------------
create table diario.diary_entries (
  -- O app gera o id: tocar duas vezes em "salvar" não duplica o registro
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  food_id uuid references diario.foods (id) on delete set null,
  grams numeric(7, 2) not null check (grams > 0 and grams <= 10000),
  -- Cópia do alimento no momento do registro: preserva o histórico
  food_name text not null,
  kcal_100g numeric(6, 2) not null,
  carbs_100g numeric(5, 2) not null,
  protein_100g numeric(5, 2) not null,
  fat_100g numeric(5, 2) not null,
  kcal numeric(9, 2) not null generated always as (kcal_100g * grams / 100) stored,
  carbs_g numeric(8, 2) not null generated always as (carbs_100g * grams / 100) stored,
  protein_g numeric(8, 2) not null generated always as (protein_100g * grams / 100) stored,
  fat_g numeric(8, 2) not null generated always as (fat_100g * grams / 100) stored,
  created_at timestamptz not null default now()
);
create index diary_entries_user_date_idx on diario.diary_entries (user_id, entry_date);
create index diary_entries_food_id_idx on diario.diary_entries (food_id);

-- Roda com as permissões de quem registra: só enxerga alimentos públicos ou próprios
create function diario.copy_food_to_diary_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select f.name, f.kcal_100g, f.carbs_100g, f.protein_100g, f.fat_100g
    into new.food_name, new.kcal_100g, new.carbs_100g, new.protein_100g, new.fat_100g
    from diario.foods f
   where f.id = new.food_id;
  if not found then
    raise exception 'alimento inexistente' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger copy_food before insert on diario.diary_entries
  for each row execute function diario.copy_food_to_diary_entry();

-- Peso: um registro por dia ---------------------------------------------------
create table diario.weight_entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  weight_kg numeric(5, 2) not null check (weight_kg between 25 and 400),
  created_at timestamptz not null default now(),
  primary key (user_id, entry_date)
);

-- Busca pelo começo das palavras, sem diferenciar acentos nem pontuação ---------
-- Mesma regra de src/lib/search.ts; tests/db.test.ts compara as duas
-- shortcut: varre a tabela inteira, trocar por índice pg_trgm ao importar o Open Food Facts
create function diario.search_foods(query text)
returns setof diario.foods
language sql
stable
set search_path = ''
as $$
  with search as (
    select array_agg(regexp_replace(word, '(...)s$', '\1') order by position) as words
      from regexp_split_to_table(extensions.unaccent(lower(query)), '[^a-z0-9]+') with ordinality as w (word, position)
     where word not in ('', 'de', 'da', 'do', 'das', 'dos')
  )
  select f.*
    from search
    cross join diario.foods f
    cross join lateral (
      select ' ' || btrim(regexp_replace(extensions.unaccent(lower(concat_ws(' ', f.name, f.search_terms))), '[^a-z0-9]+', ' ', 'g')) as content
    ) t
   where search.words is not null
     and not exists (select 1 from unnest(search.words) as word where strpos(t.content, ' ' || word) = 0)
   order by
     (f.owner_id is not null) desc,
     (strpos(t.content || ' ', ' ' || search.words[1] || ' ') = 1) desc,
     (strpos(t.content, ' ' || search.words[1]) = 1) desc,
     f.popular desc,
     t.content ~ ' cr(u|ua|us|uas)( |$)',
     char_length(f.name),
     f.name collate "C"
   limit 50;
$$;

-- Exclusão: apaga todos os dados da pessoa neste app -------------------------------
-- O login em auth.users fica, porque também dá acesso ao outro app do projeto.
-- shortcut: em um projeto só do diário, trocar por delete from auth.users
create function diario.delete_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from diario.diary_entries where user_id = auth.uid();
  delete from diario.foods where owner_id = auth.uid();
  delete from diario.weight_entries where user_id = auth.uid();
  delete from diario.goals where user_id = auth.uid();
  delete from diario.profiles where user_id = auth.uid();
$$;

-- Permissões -------------------------------------------------------------------
alter table diario.profiles enable row level security;
alter table diario.goals enable row level security;
alter table diario.foods enable row level security;
alter table diario.diary_entries enable row level security;
alter table diario.weight_entries enable row level security;

revoke all on diario.profiles, diario.goals, diario.foods, diario.diary_entries, diario.weight_entries
  from anon, authenticated;

grant select, insert, update on diario.profiles, diario.goals to authenticated;
grant select, insert, update, delete on diario.foods, diario.weight_entries to authenticated;
grant select, delete on diario.diary_entries to authenticated;
grant insert (id, user_id, entry_date, meal, food_id, grams) on diario.diary_entries to authenticated;
grant update (entry_date, meal, grams) on diario.diary_entries to authenticated;

revoke execute on function diario.copy_food_to_diary_entry(), diario.search_foods(text), diario.delete_account()
  from public, anon, authenticated;
grant execute on function diario.search_foods(text), diario.delete_account() to authenticated;

create policy "próprio perfil" on diario.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "próprias metas" on diario.goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "próprio diário" on diario.diary_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "próprio peso" on diario.weight_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "ler alimentos públicos e próprios" on diario.foods for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "criar alimento próprio" on diario.foods for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "editar alimento próprio" on diario.foods for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "excluir alimento próprio" on diario.foods for delete to authenticated
  using (owner_id = (select auth.uid()));
