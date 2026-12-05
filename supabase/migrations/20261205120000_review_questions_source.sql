-- Story 4.5: gjennomgangsspørsmål laget med KI (FR-27).
-- - `review_questions.source` sier hvor spørsmålet kommer fra: `notatfil` (`## Gjennomgangsspørsmål` i
--   notatfila, standard) eller `ki` (`## Gjennomgangsspørsmål (laget med KI)` i innholdsfila, laget i
--   Claude Code). Eksisterende rader blir `notatfil`.
-- - `sync_review_questions` får `p_source` og setter kilden på aktive, gjenaktiverte og nye spørsmål.
--   Med `ki` og aktive `notatfil`-spørsmål i kapittelet gir den en feil, og ingenting er endret, så
--   KI-spørsmål aldri erstatter eierens egne.
-- Den gamle signaturen droppes. Samme rettigheter og oppførsel ellers
-- (20261127130000_review_questions_sync_guard.sql).

alter table public.review_questions
  add column source text not null default 'notatfil',
  add constraint review_questions_source_check check (source in ('notatfil', 'ki'));

drop function public.sync_review_questions(uuid, uuid, jsonb);

create function public.sync_review_questions(
  p_owner_id uuid,
  p_chapter_id uuid,
  p_questions jsonb,
  p_source text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_question record;
  v_id uuid;
  v_added integer := 0;
  v_retired integer := 0;
begin
  if p_source is null or p_source not in ('notatfil', 'ki') then
    raise exception 'p_source må være notatfil eller ki' using errcode = '22023';
  end if;

  if p_questions is null or jsonb_typeof(p_questions) <> 'array' then
    raise exception 'p_questions må være en liste' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_questions) as q(value)
    where jsonb_typeof(q.value) is distinct from 'object'
      or coalesce(btrim(q.value ->> 'text'), '') = ''
      or coalesce(btrim(q.value ->> 'normalized_text'), '') = ''
  ) then
    raise exception 'hvert spørsmål må ha text og normalized_text' using errcode = '22023';
  end if;

  -- Låser kapittelet, så to importer av samme kapittel ikke går i hverandre.
  perform 1
  from public.chapters c
  where c.id = p_chapter_id
    and c.owner_id = p_owner_id
  for update;

  if not found then
    return null;
  end if;

  -- Spørsmål laget med KI erstatter aldri spørsmål fra notatfila.
  if p_source = 'ki' and exists (
    select 1
    from public.review_questions r
    where r.owner_id = p_owner_id
      and r.chapter_id = p_chapter_id
      and r.status = 'aktiv'
      and r.source = 'notatfil'
  ) then
    raise exception 'kapittelet har gjennomgangsspørsmål fra notatfila' using errcode = '23514';
  end if;

  -- Notatfila valideres før importen skriver, men et dobbelt spørsmål her ville ellers gitt feil antall.
  if (select count(*) from jsonb_array_elements(p_questions))
     <> (select count(distinct q.value ->> 'normalized_text') from jsonb_array_elements(p_questions) as q(value)) then
    raise exception 'samme spørsmål står to ganger' using errcode = '23505';
  end if;

  update public.review_questions r
  set status = 'trukket', retired_at = now()
  where r.owner_id = p_owner_id
    and r.chapter_id = p_chapter_id
    and r.status = 'aktiv'
    and r.normalized_text not in (
      select q.value ->> 'normalized_text' from jsonb_array_elements(p_questions) as q(value)
    );
  get diagnostics v_retired = row_count;

  for v_question in
    select
      q.value ->> 'text' as question_text,
      q.value ->> 'normalized_text' as normalized_text,
      q.ordinality::integer as position
    from jsonb_array_elements(p_questions) with ordinality as q(value, ordinality)
    order by q.ordinality
  loop
    select r.id into v_id
    from public.review_questions r
    where r.owner_id = p_owner_id
      and r.chapter_id = p_chapter_id
      and r.status = 'aktiv'
      and r.normalized_text = v_question.normalized_text;

    if found then
      -- Bare når plassen, teksten eller kilden er endret, så uendrede rader ikke røres.
      update public.review_questions r
      set position = v_question.position, text = v_question.question_text, source = p_source
      where r.id = v_id
        and (r.position, r.text, r.source) is distinct from (v_question.position, v_question.question_text, p_source);
      continue;
    end if;

    v_added := v_added + 1;

    select r.id into v_id
    from public.review_questions r
    where r.owner_id = p_owner_id
      and r.chapter_id = p_chapter_id
      and r.status = 'trukket'
      and r.normalized_text = v_question.normalized_text
    order by r.retired_at desc
    limit 1;

    if found then
      update public.review_questions r
      set status = 'aktiv', retired_at = null, position = v_question.position, text = v_question.question_text,
          source = p_source
      where r.id = v_id;
    else
      insert into public.review_questions (owner_id, chapter_id, position, text, normalized_text, source)
      values (p_owner_id, p_chapter_id, v_question.position, v_question.question_text, v_question.normalized_text, p_source);
    end if;
  end loop;

  return jsonb_build_object(
    'active', jsonb_array_length(p_questions),
    'added', v_added,
    'retired', v_retired
  );
end;
$$;

revoke execute on function public.sync_review_questions(uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.sync_review_questions(uuid, uuid, jsonb, text) to service_role;
