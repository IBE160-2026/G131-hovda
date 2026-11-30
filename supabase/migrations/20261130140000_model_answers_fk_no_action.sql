-- Story 4.3, etter gjennomgangen: et skrevet svar slettes aldri fordi modellsvarversjonen det er
-- vurdert mot, slettes. `on delete no action` stopper slettingen av et modellsvar som et svar viser
-- til (23503), i stedet for å slette svaret med. Svar og modellsvar forsvinner fortsatt sammen når
-- spørsmålet, kapittelet eller emnet slettes, fordi begge slettes i samme setning, og `no action`
-- sjekkes først når setningen er ferdig.

alter table public.written_answers
  drop constraint written_answers_model_answer_fkey,
  add constraint written_answers_model_answer_fkey
    foreign key (owner_id, model_answer_id, question_id)
    references public.review_model_answers (owner_id, id, question_id)
    on delete no action;
