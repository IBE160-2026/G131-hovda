-- Story 4.2: kapittelgjennomgangen, overhoppene og de skrevne svarene (FR-28, AD-6, AD-16).
-- Eier med FK til auth.users og on delete cascade, sammensatte FK-er, RLS og GRANT (AD-10).
-- Bare brukstilfellene i src/application/chapterReview.ts skriver her. En gjennomgang hører til en
-- økt, og hvert svar hører til gjennomgangen og samme økt. Rekkefølgen lagres ikke: den regnes ut i
-- domenet (src/domain/chapterReview.ts) fra spørsmålene, svarene og overhoppene. Et svar fryses når
-- det er lagret, og første svar gjelder. En ferdig gjennomgang endres aldri.

-- Gjennomganger ---------------------------------------------------------------

create table public.chapter_reviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  chapter_id uuid not null,
  status text not null default 'pågår',
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chapter_reviews_status_check check (status in ('pågår', 'ferdig')),
  constraint chapter_reviews_finished_check check ((status = 'ferdig') = (finished_at is not null)),
  constraint chapter_reviews_owner_id_id_key unique (owner_id, id),
  -- Så et svar kan kreve samme økt som gjennomgangen.
  constraint chapter_reviews_owner_id_id_session_id_key unique (owner_id, id, session_id),
  constraint chapter_reviews_session_fkey
    foreign key (owner_id, session_id)
    references public.sessions (owner_id, id)
    on delete cascade,
  constraint chapter_reviews_chapter_fkey
    foreign key (owner_id, chapter_id)
    references public.chapters (owner_id, id)
    on delete cascade
);

-- Én gjennomgang i gang per kapittel.
create unique index chapter_reviews_one_in_progress_idx
  on public.chapter_reviews (owner_id, chapter_id)
  where status = 'pågår';

create index chapter_reviews_chapter_id_created_at_idx
  on public.chapter_reviews (owner_id, chapter_id, created_at);

create trigger chapter_reviews_set_updated_at
before update on public.chapter_reviews
for each row execute function public.set_updated_at();

-- En ferdig gjennomgang endres aldri.
create function public.chapter_reviews_freeze_finished()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'ferdig' and (
    new.status is distinct from old.status
    or new.finished_at is distinct from old.finished_at
    or new.session_id is distinct from old.session_id
    or new.chapter_id is distinct from old.chapter_id
  ) then
    raise exception 'En ferdig kapittelgjennomgang kan ikke endres.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger chapter_reviews_freeze_finished
before update on public.chapter_reviews
for each row execute function public.chapter_reviews_freeze_finished();

-- Overhopp --------------------------------------------------------------------

-- At et spørsmål ble hoppet over i gjennomgangen, og når sist. Hoppes det over igjen, flyttes
-- `skipped_at`, så spørsmålet havner sist igjen.
create table public.chapter_review_skips (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  review_id uuid not null,
  question_id uuid not null,
  skipped_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint chapter_review_skips_pkey primary key (review_id, question_id),
  constraint chapter_review_skips_review_fkey
    foreign key (owner_id, review_id)
    references public.chapter_reviews (owner_id, id)
    on delete cascade,
  constraint chapter_review_skips_question_fkey
    foreign key (owner_id, question_id)
    references public.review_questions (owner_id, id)
    on delete cascade
);

create index chapter_review_skips_question_id_idx on public.chapter_review_skips (question_id);

-- Skrevne svar ----------------------------------------------------------------

-- Selvvurderingen (`self_assessment`) kommer i 4.3.
create table public.written_answers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  review_id uuid not null,
  question_id uuid not null,
  text text not null,
  answered_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- Trimmet, ikke tomt og høyst 5000 tegn, som `reviewAnswer` i domenet.
  constraint written_answers_text_check check (text = btrim(text) and text <> '' and char_length(text) <= 5000),
  -- Første svar gjelder.
  constraint written_answers_one_per_question unique (review_id, question_id),
  constraint written_answers_owner_id_id_key unique (owner_id, id),
  constraint written_answers_session_fkey
    foreign key (owner_id, session_id)
    references public.sessions (owner_id, id)
    on delete cascade,
  -- Svaret hører til gjennomgangen og økta den hører til.
  constraint written_answers_review_fkey
    foreign key (owner_id, review_id, session_id)
    references public.chapter_reviews (owner_id, id, session_id)
    on delete cascade,
  constraint written_answers_question_fkey
    foreign key (owner_id, question_id)
    references public.review_questions (owner_id, id)
    on delete cascade
);

create index written_answers_question_id_idx on public.written_answers (question_id);
create index written_answers_session_id_idx on public.written_answers (owner_id, session_id);

-- Svar og overhopp lagres bare i en gjennomgang som pågår, og bare for spørsmål i kapittelet den
-- gjelder. 55000: brukstilfellet leser det som «ingenting endret».
create function public.chapter_review_rows_check()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_review_chapter uuid;
  v_question_chapter uuid;
begin
  select r.status, r.chapter_id into v_status, v_review_chapter
  from public.chapter_reviews r
  where r.id = new.review_id and r.owner_id = new.owner_id;

  select q.chapter_id into v_question_chapter
  from public.review_questions q
  where q.id = new.question_id and q.owner_id = new.owner_id;

  if v_status is distinct from 'pågår' then
    raise exception 'Kapittelgjennomgangen pågår ikke.' using errcode = '55000';
  end if;
  if v_question_chapter is distinct from v_review_chapter then
    raise exception 'Spørsmålet hører ikke til kapittelet.' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger chapter_review_skips_check
before insert or update on public.chapter_review_skips
for each row execute function public.chapter_review_rows_check();

create trigger written_answers_check
before insert on public.written_answers
for each row execute function public.chapter_review_rows_check();

-- RLS og GRANT ----------------------------------------------------------------

alter table public.chapter_reviews enable row level security;
alter table public.chapter_review_skips enable row level security;
alter table public.written_answers enable row level security;

create policy "Eieren leser egne kapittelgjennomganger" on public.chapter_reviews
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Eieren oppretter egne kapittelgjennomganger" on public.chapter_reviews
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Eieren endrer egne kapittelgjennomganger" on public.chapter_reviews
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Eieren leser egne overhopp" on public.chapter_review_skips
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Eieren oppretter egne overhopp" on public.chapter_review_skips
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Eieren endrer egne overhopp" on public.chapter_review_skips
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Eieren leser egne skrevne svar" on public.written_answers
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Eieren oppretter egne skrevne svar" on public.written_answers
  for insert to authenticated with check ((select auth.uid()) = owner_id);

-- Gjennomganger og overhopp slettes bare med kapittelet (cascade), og svarene endres aldri. Tidligere
-- runder og svar blir derfor stående.
revoke all on table public.chapter_reviews, public.chapter_review_skips, public.written_answers from anon, authenticated;
grant select, insert, update on table public.chapter_reviews, public.chapter_review_skips to authenticated;
grant select, insert on table public.written_answers to authenticated;
grant select, insert, update, delete on table public.chapter_reviews, public.chapter_review_skips, public.written_answers
  to service_role;

revoke all on function public.chapter_reviews_freeze_finished(), public.chapter_review_rows_check()
  from public, anon, authenticated;

-- Lager økt og gjennomgang som `pågår` i én transaksjon, som `create_quiz`. Gir gjennomgangens id.
-- Har kapittelet alt en gjennomgang i gang, feiler hele kallet med 23505, og ingenting lagres.
-- `security invoker`: kjører som den innloggede, så RLS gjelder, og eieren er auth.uid().
create function public.create_chapter_review(p_chapter_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := (select auth.uid());
  v_session_id uuid;
  v_review_id uuid;
begin
  insert into public.sessions (owner_id) values (v_owner) returning id into v_session_id;

  insert into public.chapter_reviews (owner_id, session_id, chapter_id)
  values (v_owner, v_session_id, p_chapter_id)
  returning id into v_review_id;

  return v_review_id;
end;
$$;

revoke execute on function public.create_chapter_review(uuid) from public, anon;
grant execute on function public.create_chapter_review(uuid) to authenticated;
