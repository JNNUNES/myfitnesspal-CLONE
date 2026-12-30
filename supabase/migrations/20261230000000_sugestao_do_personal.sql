-- Sugestão do personal: o personal monta o cardápio de cada aluno, e o aluno registra o que quiser dele.
-- O vínculo é do outro app (public.trainer_students) e só é lido aqui.

-- Função em texto, e não política direta: assim o outro app pode mudar as próprias tabelas.
-- Só responde sobre quem pergunta, para ninguém consultar o vínculo dos outros
create function diario.linked(trainer uuid, student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() in (trainer, student) and exists (
    select 1 from public.trainer_students ts
     where ts.trainer_id = trainer and ts.student_id = student and ts.status = 'active'
  );
$$;

-- shortcut: um aluno com dois personais vê as duas sugestões somadas, separar se isso acontecer
create table diario.suggestion_items (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  food_id uuid references diario.foods (id) on delete set null,
  grams numeric(7, 2) not null check (grams > 0 and grams <= 10000),
  -- Cópia do alimento, como no diário: o aluno não enxerga os alimentos criados pelo personal
  food_name text not null,
  kcal_100g numeric(6, 2) not null,
  carbs_100g numeric(5, 2) not null,
  protein_100g numeric(5, 2) not null,
  fat_100g numeric(5, 2) not null,
  kcal numeric(9, 2) not null generated always as (kcal_100g * grams / 100) stored,
  carbs_g numeric(8, 2) not null generated always as (carbs_100g * grams / 100) stored,
  protein_g numeric(8, 2) not null generated always as (protein_100g * grams / 100) stored,
  fat_g numeric(8, 2) not null generated always as (fat_100g * grams / 100) stored,
  created_at timestamptz not null default clock_timestamp()
);
create index suggestion_items_student_idx on diario.suggestion_items (student_id);
create index suggestion_items_trainer_idx on diario.suggestion_items (trainer_id, student_id);
create index suggestion_items_food_idx on diario.suggestion_items (food_id);

-- Sem food_id só chega aqui a cópia feita por copy_suggestion, que já traz os valores
create trigger copy_food before insert on diario.suggestion_items
  for each row when (new.food_id is not null) execute function diario.copy_food_to_diary_entry();

-- Diário: de qual item da sugestão veio o registro -----------------------------
alter table diario.diary_entries
  add column suggestion_id uuid references diario.suggestion_items (id) on delete set null,
  -- Tocar duas vezes em "Comi isto" não duplica
  add constraint sugestao_uma_vez_por_dia unique (user_id, entry_date, suggestion_id);
create index diary_entries_suggestion_idx on diario.diary_entries (suggestion_id);

-- Roda com as permissões de quem registra: só enxerga sugestão de vínculo ativo
create function diario.copy_suggestion_to_diary_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select s.food_id, s.food_name, s.kcal_100g, s.carbs_100g, s.protein_100g, s.fat_100g
    into new.food_id, new.food_name, new.kcal_100g, new.carbs_100g, new.protein_100g, new.fat_100g
    from diario.suggestion_items s
   where s.id = new.suggestion_id and s.student_id = new.user_id;
  if not found then
    raise exception 'sugestão inexistente' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

drop trigger copy_food on diario.diary_entries;
create trigger copy_food before insert on diario.diary_entries
  for each row when (new.suggestion_id is null) execute function diario.copy_food_to_diary_entry();
create trigger copy_suggestion before insert on diario.diary_entries
  for each row when (new.suggestion_id is not null) execute function diario.copy_suggestion_to_diary_entry();

-- Alunos ativos de quem chama. Da área privada do aluno, só sai a meta de calorias
create function diario.my_students()
returns table (id uuid, name text, goal_kcal smallint, suggestion_kcal numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.name,
         (select g.kcal from diario.goals g
           where g.user_id = p.id and g.starts_on <= current_date
           order by g.starts_on desc limit 1),
         (select sum(i.kcal) from diario.suggestion_items i
           where i.trainer_id = auth.uid() and i.student_id = p.id)
    from public.profiles p
   where p.id in (select ts.student_id from public.trainer_students ts where ts.trainer_id = auth.uid() and ts.status = 'active')
   order by p.name, p.id;
$$;

-- Copia a sugestão de um aluno para outro que ainda não tem nenhuma
create function diario.copy_suggestion(from_student uuid, to_student uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into diario.suggestion_items
    (trainer_id, student_id, meal, food_id, grams, food_name, kcal_100g, carbs_100g, protein_100g, fat_100g, created_at)
  select i.trainer_id, to_student, i.meal, i.food_id, i.grams, i.food_name, i.kcal_100g, i.carbs_100g, i.protein_100g, i.fat_100g, i.created_at
    from diario.suggestion_items i
   where i.trainer_id = auth.uid() and i.student_id = from_student
     and diario.linked(auth.uid(), from_student) and diario.linked(auth.uid(), to_student)
     and not exists (
       select 1 from diario.suggestion_items t where t.trainer_id = auth.uid() and t.student_id = to_student
     );
$$;

create or replace function diario.delete_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from diario.diary_entries where user_id = auth.uid();
  delete from diario.suggestion_items where auth.uid() in (trainer_id, student_id);
  delete from diario.foods where owner_id = auth.uid();
  delete from diario.weight_entries where user_id = auth.uid();
  delete from diario.goals where user_id = auth.uid();
  delete from diario.profiles where user_id = auth.uid();
$$;

-- Permissões -------------------------------------------------------------------
alter table diario.suggestion_items enable row level security;
revoke all on diario.suggestion_items from anon, authenticated;
grant select, delete on diario.suggestion_items to authenticated;
grant insert (id, student_id, meal, food_id, grams) on diario.suggestion_items to authenticated;
grant update (meal, grams) on diario.suggestion_items to authenticated;
grant insert (suggestion_id) on diario.diary_entries to authenticated;

revoke execute on function diario.linked(uuid, uuid), diario.copy_suggestion_to_diary_entry(), diario.my_students(),
  diario.copy_suggestion(uuid, uuid) from public, anon, authenticated;
grant execute on function diario.linked(uuid, uuid), diario.my_students(), diario.copy_suggestion(uuid, uuid) to authenticated;

create policy "personal cuida da sugestão dos seus alunos" on diario.suggestion_items for all to authenticated
  using (trainer_id = (select auth.uid()) and diario.linked(trainer_id, student_id))
  with check (trainer_id = (select auth.uid()) and diario.linked(trainer_id, student_id));
create policy "aluno lê a própria sugestão" on diario.suggestion_items for select to authenticated
  using (student_id = (select auth.uid()) and diario.linked(trainer_id, student_id));
