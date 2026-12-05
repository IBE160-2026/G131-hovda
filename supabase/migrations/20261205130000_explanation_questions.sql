-- Story 5.1: forklaringsspørsmål per delkapittel med modellsvar (FR-17, FR-18, AD-4, AD-7, AD-18).
-- Eier med FK til auth.users og on delete cascade, sammensatt FK til delkapittelet, RLS og GRANT
-- (AD-10).
--
-- Spørsmålene og modellsvarene lages i Claude Code etter `notater/_instruksjoner/forklaring.v1.md` og
-- står under `## Forklaringsspørsmål` i innholdsfila. Bare importen skriver her, med
-- `replace_explanation_questions` og service role. Den innloggede brukeren kan bare lese sine egne.
--
-- ID-en er stabil, og ingenting slettes: når nye spørsmål legges inn for et delkapittel, får alle
-- som var aktive, også besvarte, status 'trukket' og retired_at. Den normaliserte teksten
-- (whitespace slått sammen, trimmet og med små bokstaver) regnes ut i appen med
-- `normalizeExplanationQuestion` (src/domain/explanationQuestions.ts).
--
-- Svar på forklaringsspørsmål (5.2) skal peke hit med `on delete no action`, så svarene ikke slettes
-- med spørsmålet.

create table public.explanation_questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subchapter_id uuid not null,
  -- Plassen i innholdsfila (`#### n`), fra 1.
  position integer not null,
  text text not null,
  normalized_text text not null,
  -- Ordlyden fra emnets læringsutbytte som svaret måles mot.
  learning_outcomes text[] not null,
  -- Hovedpunktene et godt svar tar med.
  points text[] not null,
  input_hash text not null,
  model_id text not null,
  prompt_version text not null,
  status text not null default 'aktiv',
  retired_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint explanation_questions_status_check check (status in ('aktiv', 'trukket')),
  constraint explanation_questions_retired_check check ((status = 'trukket') = (retired_at is not null)),
  constraint explanation_questions_position_positive check (position > 0),
  constraint explanation_questions_text_not_blank check (btrim(text) <> '' and btrim(normalized_text) <> ''),
  constraint explanation_questions_lists_check check (cardinality(learning_outcomes) > 0 and cardinality(points) > 0),
  constraint explanation_questions_input_hash_check check (input_hash ~ '^[0-9a-f]{64}$'),
  constraint explanation_questions_made_check check (btrim(model_id) <> '' and btrim(prompt_version) <> ''),
  constraint explanation_questions_owner_id_id_key unique (owner_id, id),
  constraint explanation_questions_subchapter_fkey
    foreign key (owner_id, subchapter_id)
    references public.subchapters (owner_id, id)
    on delete cascade
);

-- Samme spørsmål og samme plass kan bare være aktive én gang per delkapittel.
create unique index explanation_questions_active_text_key
  on public.explanation_questions (owner_id, subchapter_id, normalized_text)
  where status = 'aktiv';

create unique index explanation_questions_active_position_key
  on public.explanation_questions (owner_id, subchapter_id, position)
  where status = 'aktiv';

create index explanation_questions_subchapter_idx
  on public.explanation_questions (owner_id, subchapter_id, position);

create trigger explanation_questions_set_updated_at
before update on public.explanation_questions
for each row execute function public.set_updated_at();

alter table public.explanation_questions enable row level security;

create policy "Eieren leser egne forklaringsspørsmål" on public.explanation_questions
  for select to authenticated using ((select auth.uid()) = owner_id);

-- Ingen insert, update eller delete for innloggede: bare importen skriver (service role).
revoke all on table public.explanation_questions from anon, authenticated;
grant select on table public.explanation_questions to authenticated;
grant select, insert, update on table public.explanation_questions to service_role;

-- Gjør `p_questions` ([{ "text", "normalized_text", "learning_outcomes": [...], "points": [...],
-- "input_hash", "model_id", "prompt_version" }] i filens rekkefølge) til delkapittelets aktive
-- forklaringsspørsmål i én transaksjon:
-- - alle som var aktive, også besvarte, får status 'trukket' og retired_at,
-- - de nye legges inn som aktive på plass 1, 2 og så videre.
-- Gir { active, added, retired }, eller null når delkapittelet ikke finnes eller ikke er eierens.
-- Ugyldig `p_questions` gir en feil, og ingenting er endret. Importen kjører med service role uten
-- innlogget økt, så eieren gis som argument, og funksjonen kan bare kalles av service_role.
create function public.replace_explanation_questions(p_owner_id uuid, p_subchapter_id uuid, p_questions jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_retired integer := 0;
begin
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) = 0 then
    raise exception 'p_questions må være en liste med minst ett spørsmål' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_questions) as q(value)
    where jsonb_typeof(q.value) is distinct from 'object'
      or coalesce(btrim(q.value ->> 'text'), '') = ''
      or coalesce(btrim(q.value ->> 'normalized_text'), '') = ''
      or coalesce(btrim(q.value ->> 'model_id'), '') = ''
      or coalesce(btrim(q.value ->> 'prompt_version'), '') = ''
      or coalesce(q.value ->> 'input_hash', '') !~ '^[0-9a-f]{64}$'
      -- CASE, så lengden og elementene bare leses når begge er lister.
      or case
        when jsonb_typeof(q.value -> 'learning_outcomes') = 'array' and jsonb_typeof(q.value -> 'points') = 'array' then
          jsonb_array_length(q.value -> 'learning_outcomes') = 0
          or jsonb_array_length(q.value -> 'points') = 0
          or exists (
            select 1
            from jsonb_array_elements((q.value -> 'learning_outcomes') || (q.value -> 'points')) as e(item)
            where jsonb_typeof(e.item) is distinct from 'string' or btrim(e.item #>> '{}') = ''
          )
        else true
      end
  ) then
    raise exception 'hvert spørsmål må ha tekst, læringsutbytte, hovedpunkter, hash, modell og versjon'
      using errcode = '22023';
  end if;

  -- Innholdsfila valideres før importen skriver, men et dobbelt spørsmål her ville ellers brutt indeksen.
  if (select count(*) from jsonb_array_elements(p_questions))
     <> (select count(distinct q.value ->> 'normalized_text') from jsonb_array_elements(p_questions) as q(value)) then
    raise exception 'samme spørsmål står to ganger' using errcode = '23505';
  end if;

  -- Låser delkapittelet, så to importer av samme delkapittel ikke går i hverandre.
  perform 1
  from public.subchapters s
  where s.id = p_subchapter_id
    and s.owner_id = p_owner_id
  for update;

  if not found then
    return null;
  end if;

  update public.explanation_questions e
  set status = 'trukket', retired_at = now()
  where e.owner_id = p_owner_id
    and e.subchapter_id = p_subchapter_id
    and e.status = 'aktiv';
  get diagnostics v_retired = row_count;

  insert into public.explanation_questions (
    owner_id, subchapter_id, position, text, normalized_text, learning_outcomes, points, input_hash, model_id,
    prompt_version
  )
  select
    p_owner_id,
    p_subchapter_id,
    q.ordinality::integer,
    q.value ->> 'text',
    q.value ->> 'normalized_text',
    array(select jsonb_array_elements_text(q.value -> 'learning_outcomes')),
    array(select jsonb_array_elements_text(q.value -> 'points')),
    q.value ->> 'input_hash',
    q.value ->> 'model_id',
    q.value ->> 'prompt_version'
  from jsonb_array_elements(p_questions) with ordinality as q(value, ordinality)
  order by q.ordinality;

  return jsonb_build_object(
    'active', jsonb_array_length(p_questions),
    'added', jsonb_array_length(p_questions),
    'retired', v_retired
  );
end;
$$;

revoke execute on function public.replace_explanation_questions(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.replace_explanation_questions(uuid, uuid, jsonb) to service_role;
