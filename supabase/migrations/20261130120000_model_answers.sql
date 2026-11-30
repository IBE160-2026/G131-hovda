-- Story 4.3: modellsvar på gjennomgangsspørsmålene og selvvurdering på de skrevne svarene (FR-19,
-- FR-6, AD-7, AD-18). Eier med FK til auth.users og on delete cascade, sammensatte FK-er, RLS og
-- GRANT (AD-10).
--
-- Modellsvarene lages i Claude Code og står i innholdsfila (`## Modellsvar`). Bare importen skriver
-- dem, med service role. Hver import med endret innhold gir en ny versjon, og siste versjon vises.
-- Den innloggede brukeren kan bare lese sine egne.
--
-- Selvvurderingen (`self_assessment`) lagres på det skrevne svaret, sammen med modellsvarversjonen
-- som ble vist (`model_answer_id`). Begge settes én gang, også når gjennomgangen er ferdig, og endres
-- aldri etterpå. Bare `assessReviewAnswer` i src/application/chapterReview.ts skriver dem.

-- Modellsvar ------------------------------------------------------------------

create table public.review_model_answers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_id uuid not null,
  -- Ordlyden fra emnets læringsutbytte som modellsvaret måles mot.
  learning_outcomes text[] not null,
  -- Hovedpunktene et godt svar tar med.
  points text[] not null,
  input_hash text not null,
  model_id text not null,
  prompt_version text not null,
  created_at timestamptz not null default now(),
  constraint review_model_answers_lists_check check (cardinality(learning_outcomes) > 0 and cardinality(points) > 0),
  constraint review_model_answers_input_hash_check check (input_hash ~ '^[0-9a-f]{64}$'),
  constraint review_model_answers_owner_id_id_key unique (owner_id, id),
  -- Så et svar kan kreve et modellsvar til samme spørsmål.
  constraint review_model_answers_owner_id_id_question_id_key unique (owner_id, id, question_id),
  constraint review_model_answers_question_fkey
    foreign key (owner_id, question_id)
    references public.review_questions (owner_id, id)
    on delete cascade
);

create index review_model_answers_question_idx
  on public.review_model_answers (owner_id, question_id, created_at desc);

alter table public.review_model_answers enable row level security;

create policy "Eieren leser egne modellsvar" on public.review_model_answers
  for select to authenticated using ((select auth.uid()) = owner_id);

-- Ingen insert, update eller delete for innloggede: bare importen skriver (service role).
revoke all on table public.review_model_answers from anon, authenticated;
grant select on table public.review_model_answers to authenticated;
grant select, insert on table public.review_model_answers to service_role;

-- Selvvurdering ---------------------------------------------------------------

alter table public.written_answers
  add column self_assessment text,
  add column model_answer_id uuid,
  add constraint written_answers_self_assessment_check
    check (self_assessment is null or self_assessment in ('det meste', 'noe', 'lite')),
  -- En selvvurdering er alltid gjort mot et modellsvar.
  add constraint written_answers_assessed_check check ((self_assessment is null) = (model_answer_id is null)),
  -- Modellsvaret hører til samme spørsmål som svaret.
  add constraint written_answers_model_answer_fkey
    foreign key (owner_id, model_answer_id, question_id)
    references public.review_model_answers (owner_id, id, question_id)
    on delete cascade;

create index written_answers_model_answer_id_idx on public.written_answers (model_answer_id);

-- Et svar endres aldri. Det eneste som kan endres, er at selvvurderingen settes én gang.
create function public.written_answers_assess_once()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.self_assessment is not null
    or new.self_assessment is null
    or new.id is distinct from old.id
    or new.owner_id is distinct from old.owner_id
    or new.session_id is distinct from old.session_id
    or new.review_id is distinct from old.review_id
    or new.question_id is distinct from old.question_id
    or new.text is distinct from old.text
    or new.answered_at is distinct from old.answered_at
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Et skrevet svar kan bare få selvvurdering én gang.' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger written_answers_assess_once
before update on public.written_answers
for each row execute function public.written_answers_assess_once();

revoke all on function public.written_answers_assess_once() from public, anon, authenticated;

create policy "Eieren vurderer egne skrevne svar" on public.written_answers
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

grant update (self_assessment, model_answer_id) on table public.written_answers to authenticated;
