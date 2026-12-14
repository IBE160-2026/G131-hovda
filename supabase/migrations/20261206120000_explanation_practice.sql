-- Story 5.2: eieren trener på forklaringsspørsmål (FR-18, FR-19, AD-16). Eier med FK til auth.users og
-- on delete cascade, sammensatte FK-er, RLS og GRANT (AD-10).
--
-- En øving (`explanation_practices`) hører til en økt og gjelder hele emnet eller ett delkapittel.
-- Rekkefølgen på spørsmålene regnes ut i domenet (src/domain/explanationPractice.ts) når økta starter,
-- og lagres i `question_ids`, så en omlasting gir samme spørsmål. Svarene (`explanation_answers`)
-- hører til øvingen og samme økt, fryses når de er lagret, og får en selvvurdering én gang.
-- Bare brukstilfellene i src/application/explanationPractice.ts skriver her. Svar peker på
-- forklaringsspørsmålet med `on delete no action`, så et svar aldri slettes med spørsmålet.
-- Ingen `endSession` og ingen vurdering etter økta før 5.3.

-- Øvinger ---------------------------------------------------------------------

create table public.explanation_practices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  course_id uuid not null,
  -- Null betyr hele emnet.
  subchapter_id uuid,
  -- Spørsmålene i rekkefølgen de tilbys, regnet ut da økta startet.
  question_ids uuid[] not null,
  created_at timestamptz not null default now(),
  constraint explanation_practices_questions_check check (cardinality(question_ids) > 0),
  constraint explanation_practices_owner_id_id_key unique (owner_id, id),
  -- Så et svar kan kreve samme økt som øvingen.
  constraint explanation_practices_owner_id_id_session_id_key unique (owner_id, id, session_id),
  constraint explanation_practices_session_fkey
    foreign key (owner_id, session_id)
    references public.sessions (owner_id, id)
    on delete cascade,
  constraint explanation_practices_course_fkey
    foreign key (owner_id, course_id)
    references public.courses (owner_id, id)
    on delete cascade,
  constraint explanation_practices_subchapter_fkey
    foreign key (owner_id, subchapter_id)
    references public.subchapters (owner_id, id)
    on delete cascade
);

create index explanation_practices_course_idx
  on public.explanation_practices (owner_id, course_id, created_at);
create index explanation_practices_session_idx on public.explanation_practices (owner_id, session_id);
create index explanation_practices_subchapter_idx on public.explanation_practices (subchapter_id);

-- Spørsmålene må være eierens forklaringsspørsmål i emnet, og i delkapittelet når øvingen gjelder ett,
-- uten doble. Delkapittelet må høre til emnet.
create function public.explanation_practices_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.subchapter_id is not null and not exists (
    select 1
    from public.subchapters s
    join public.chapters c on c.id = s.chapter_id and c.owner_id = s.owner_id
    where s.id = new.subchapter_id and s.owner_id = new.owner_id and c.course_id = new.course_id
  ) then
    raise exception 'Delkapittelet hører ikke til emnet.' using errcode = '55000';
  end if;
  if (select count(distinct q) from unnest(new.question_ids) as q) <> cardinality(new.question_ids)
    or exists (
      select 1
      from unnest(new.question_ids) as q(id)
      where not exists (
        select 1
        from public.explanation_questions e
        join public.subchapters s on s.id = e.subchapter_id and s.owner_id = e.owner_id
        join public.chapters c on c.id = s.chapter_id and c.owner_id = s.owner_id
        where e.id = q.id
          and e.owner_id = new.owner_id
          and c.course_id = new.course_id
          and (new.subchapter_id is null or e.subchapter_id = new.subchapter_id)
      )
    )
  then
    raise exception 'Spørsmålene hører ikke til øvingen.' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger explanation_practices_check
before insert on public.explanation_practices
for each row execute function public.explanation_practices_check();

-- Svar ------------------------------------------------------------------------

create table public.explanation_answers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  practice_id uuid not null,
  question_id uuid not null,
  text text not null,
  answered_at timestamptz not null default now(),
  -- Selvvurderingen etter modellsvaret, satt én gang.
  self_assessment text,
  assessed_at timestamptz,
  created_at timestamptz not null default now(),
  -- Trimmet, ikke tomt og høyst 5000 tegn, som `reviewAnswer` i domenet.
  constraint explanation_answers_text_check check (text = btrim(text) and text <> '' and char_length(text) <= 5000),
  constraint explanation_answers_self_assessment_check
    check (self_assessment is null or self_assessment in ('det meste', 'noe', 'lite')),
  constraint explanation_answers_assessed_check check ((self_assessment is null) = (assessed_at is null)),
  -- Første svar gjelder.
  constraint explanation_answers_one_per_question unique (practice_id, question_id),
  constraint explanation_answers_owner_id_id_key unique (owner_id, id),
  constraint explanation_answers_session_fkey
    foreign key (owner_id, session_id)
    references public.sessions (owner_id, id)
    on delete cascade,
  -- Svaret hører til øvingen og økta den hører til.
  constraint explanation_answers_practice_fkey
    foreign key (owner_id, practice_id, session_id)
    references public.explanation_practices (owner_id, id, session_id)
    on delete cascade,
  -- Et svar slettes aldri med spørsmålet (sjekkes når setningen er ferdig, så alt forsvinner fortsatt
  -- sammen når emnet slettes).
  constraint explanation_answers_question_fkey
    foreign key (owner_id, question_id)
    references public.explanation_questions (owner_id, id)
    on delete no action
);

create index explanation_answers_question_id_idx on public.explanation_answers (question_id);
create index explanation_answers_session_id_idx on public.explanation_answers (owner_id, session_id);

-- Et svar lagres bare for et spørsmål i øvingen, og uten selvvurdering. Spørsmålet kan være trukket
-- tilbake mens det ble vist.
-- 55000: brukstilfellet leser det som «ingenting endret».
create function public.explanation_answers_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Selvvurderingen settes bare etterpå, med `update`.
  if new.self_assessment is not null or new.assessed_at is not null then
    raise exception 'Et nytt forklaringssvar har ingen selvvurdering.' using errcode = '55000';
  end if;
  if not exists (
    select 1
    from public.explanation_practices p
    where p.id = new.practice_id and p.owner_id = new.owner_id and new.question_id = any (p.question_ids)
  ) then
    raise exception 'Spørsmålet hører ikke til øvingen.' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger explanation_answers_check
before insert on public.explanation_answers
for each row execute function public.explanation_answers_check();

-- Et svar endres aldri. Det eneste som kan endres, er at selvvurderingen settes én gang, og da setter
-- databasen `assessed_at`.
create function public.explanation_answers_assess_once()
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
    or new.practice_id is distinct from old.practice_id
    or new.question_id is distinct from old.question_id
    or new.text is distinct from old.text
    or new.answered_at is distinct from old.answered_at
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Et forklaringssvar kan bare få selvvurdering én gang.' using errcode = '55000';
  end if;
  new.assessed_at := now();
  return new;
end;
$$;

create trigger explanation_answers_assess_once
before update on public.explanation_answers
for each row execute function public.explanation_answers_assess_once();

-- RLS og GRANT ----------------------------------------------------------------

alter table public.explanation_practices enable row level security;
alter table public.explanation_answers enable row level security;

create policy "Eieren leser egne forklaringsøvinger" on public.explanation_practices
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Eieren oppretter egne forklaringsøvinger" on public.explanation_practices
  for insert to authenticated with check ((select auth.uid()) = owner_id);

create policy "Eieren leser egne forklaringssvar" on public.explanation_answers
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Eieren oppretter egne forklaringssvar" on public.explanation_answers
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Eieren vurderer egne forklaringssvar" on public.explanation_answers
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- Øvinger og svar slettes bare med emnet (cascade), og svarene endres aldri utover selvvurderingen.
revoke all on table public.explanation_practices, public.explanation_answers from anon, authenticated;
grant select, insert on table public.explanation_practices, public.explanation_answers to authenticated;
grant update (self_assessment) on table public.explanation_answers to authenticated;
grant select, insert, update, delete on table public.explanation_practices, public.explanation_answers
  to service_role;

revoke all on function public.explanation_practices_check(), public.explanation_answers_check(),
  public.explanation_answers_assess_once()
  from public, anon, authenticated;

-- Lager økt og øving i én transaksjon, som `create_chapter_review`. Gir øvingens id. Ugyldige
-- spørsmål eller et delkapittel utenfor emnet gir en feil (55000 fra triggeren), og ingenting lagres.
-- `security invoker`: kjører som den innloggede, så RLS gjelder, og eieren er auth.uid().
create function public.create_explanation_practice(p_course_id uuid, p_subchapter_id uuid, p_question_ids uuid[])
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := (select auth.uid());
  v_session_id uuid;
  v_practice_id uuid;
begin
  insert into public.sessions (owner_id) values (v_owner) returning id into v_session_id;

  insert into public.explanation_practices (owner_id, session_id, course_id, subchapter_id, question_ids)
  values (v_owner, v_session_id, p_course_id, p_subchapter_id, p_question_ids)
  returning id into v_practice_id;

  return v_practice_id;
end;
$$;

revoke execute on function public.create_explanation_practice(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.create_explanation_practice(uuid, uuid, uuid[]) to authenticated;
