-- Executar somente em banco descartável, após AMBAS as migrações e o seed.
-- Testa a data real do servidor sem permitir um relógio informado pelo cliente.
BEGIN;
SET LOCAL TIME ZONE 'Pacific/Auckland';
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('11111111-1111-4111-8111-111111111111','calendar-a@example.invalid','{"nome":"Conta A"}'),
  ('22222222-2222-4222-8222-222222222222','calendar-b@example.invalid','{"nome":"Conta B"}');

-- Fixture administrativo: edição anterior da mesma campanha, já conquistada.
WITH period AS (SELECT (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date AS today)
INSERT INTO public.user_missions(user_id,mission_id,mes,ano,status,criado_em)
SELECT '11111111-1111-4111-8111-111111111111', m.id, m.mes, EXTRACT(YEAR FROM p.today)::integer - 1,
  'concluida', make_timestamptz(EXTRACT(YEAR FROM p.today)::integer - 1,m.mes,1,12,0,0,'America/Sao_Paulo')
FROM public.missions m CROSS JOIN period p WHERE m.mes=EXTRACT(MONTH FROM p.today);
INSERT INTO public.badges(user_id,mes,ano)
SELECT '11111111-1111-4111-8111-111111111111', EXTRACT(MONTH FROM p.today)::int, EXTRACT(YEAR FROM p.today)::int-1
FROM (SELECT (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date AS today) p;
UPDATE public.profiles SET pontos=25,streak=1,ultimo_dia_ativo=clock_timestamp()-interval '1 year'
WHERE id='11111111-1111-4111-8111-111111111111';

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.missions) <> 24 THEN RAISE EXCEPTION 'Catálogo indisponível.'; END IF;
  BEGIN PERFORM public.get_my_progress(); RAISE EXCEPTION 'Leitura anônima permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.complete_mission('m1-1',2026); RAISE EXCEPTION 'Escrita anônima permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$
BEGIN
  IF public.get_my_progress() IS NOT NULL THEN RAISE EXCEPTION 'Snapshot sem identidade.'; END IF;
  BEGIN PERFORM public.complete_mission('m1-1',2026); RAISE EXCEPTION 'Escrita sem identidade.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
DO $$
DECLARE
  today date := (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  y integer := EXTRACT(YEAR FROM today);
  m integer := EXTRACT(MONTH FROM today);
  first_id text := 'm'||m||'-1';
  second_id text := 'm'||m||'-2';
  other_id text := 'm'||(m%12+1)||'-1';
  r jsonb;
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE nome='Conta B') THEN RAISE EXCEPTION 'RLS violada.'; END IF;
  IF to_regprocedure('public.complete_mission(text)') IS NOT NULL THEN RAISE EXCEPTION 'Assinatura antiga ativa.'; END IF;
  r := public.get_my_progress();
  IF (r->>'cycle_date')::date <> today OR r->'profile'->>'pontos' <> '25' OR r->'profile'->>'streak' <> '0'
    OR r->'missions' <> '{}'::jsonb OR r->'badges' <> '[]'::jsonb OR r->>'actions_completed' <> '0' THEN
    RAISE EXCEPTION 'Edição anterior contaminou a atual ou sequência não expirou: %', r;
  END IF;
  BEGIN PERFORM public.complete_mission(other_id,y); RAISE EXCEPTION 'Concluiu mês fora da janela.';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.complete_mission(first_id,y-1); RAISE EXCEPTION 'Ano anterior aceito.';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.complete_mission(first_id,y+1); RAISE EXCEPTION 'Ano futuro aceito.';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.complete_mission(first_id,NULL); RAISE EXCEPTION 'Ano nulo aceito.';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN UPDATE public.profiles SET pontos=999; RAISE EXCEPTION 'Escrita direta permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.user_missions(user_id,mission_id,mes,ano,status) VALUES ('11111111-1111-4111-8111-111111111111',first_id,m,y,'concluida'); RAISE EXCEPTION 'Missão direta permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.badges(user_id,mes,ano) VALUES ('11111111-1111-4111-8111-111111111111',m,y); RAISE EXCEPTION 'Emblema direto permitido.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  r := public.complete_mission(first_id,y);
  IF r->>'points_won' <> '10' OR r->>'points_total' <> '35' OR r->>'streak' <> '1'
    OR r->>'actions_completed' <> '1' OR r->'badges' <> '[]'::jsonb OR (r->>'cycle_date')::date <> today THEN
    RAISE EXCEPTION 'Primeira conclusão incorreta: %',r;
  END IF;
  r := public.complete_mission(first_id,y);
  IF r->>'points_won' <> '0' OR r->>'points_total' <> '35' OR r->>'already_completed' <> 'true' THEN RAISE EXCEPTION 'Crédito repetido: %',r; END IF;
  r := public.complete_mission(second_id,y);
  IF r->>'points_won' <> '15' OR r->>'points_total' <> '50' OR r->>'streak' <> '1'
    OR r->>'actions_completed' <> '2' OR r->'badges' <> jsonb_build_array(m) THEN RAISE EXCEPTION 'Bônus ou sequência incorretos: %',r; END IF;
  r := public.complete_mission(second_id,y);
  IF r->>'points_won' <> '0' OR r->>'bonus_won' <> 'false' THEN RAISE EXCEPTION 'Bônus repetido.'; END IF;
  IF (SELECT count(*) FROM public.user_missions) <> 4 OR (SELECT count(*) FROM public.badges) <> 2 THEN
    RAISE EXCEPTION 'Histórico da edição anterior foi perdido ou duplicado.';
  END IF;
  r := public.get_my_progress();
  IF r->>'actions_completed' <> '2' OR r->'badges' <> jsonb_build_array(m) OR r->'profile'->>'pontos' <> '50'
    OR r->'missions'->>first_id <> 'concluida' THEN RAISE EXCEPTION 'Snapshot inconsistente: %',r; END IF;
END;
$$;
SELECT set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
DO $$
DECLARE r jsonb;
BEGIN
  r := public.get_my_progress();
  IF r->'profile'->>'pontos' <> '0' OR r->'missions' <> '{}'::jsonb OR r->'badges' <> '[]'::jsonb
    OR EXISTS (SELECT 1 FROM public.user_missions) OR EXISTS (SELECT 1 FROM public.badges) THEN RAISE EXCEPTION 'Progresso de outra conta exposto.'; END IF;
END;
$$;
RESET ROLE;
UPDATE public.profiles SET ultimo_dia_ativo=clock_timestamp()-interval '2 days' WHERE id='11111111-1111-4111-8111-111111111111';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
DO $$
DECLARE
  r jsonb;
  today date := (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF public.get_my_progress()->'profile'->>'streak' <> '0' THEN RAISE EXCEPTION 'Leitura não expira sequência.'; END IF;
  r := public.complete_mission('m'||EXTRACT(MONTH FROM today)::int||'-1',EXTRACT(YEAR FROM today)::int);
  IF r->>'streak' <> '0' OR r->>'points_won' <> '0' THEN RAISE EXCEPTION 'Repetição revive sequência expirada.'; END IF;
END;
$$;
RESET ROLE;
-- Restrições também impedem inconsistências em escritas administrativas.
DO $$
DECLARE
  today date := (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  y int := EXTRACT(YEAR FROM today);
  m int := EXTRACT(MONTH FROM today);
BEGIN
  BEGIN INSERT INTO public.user_missions(user_id,mission_id,mes,ano,status,criado_em)
    VALUES ('22222222-2222-4222-8222-222222222222','m'||m||'-1',m,y-1,'concluida',clock_timestamp());
    RAISE EXCEPTION 'Data incompatível com ano aceita.';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN INSERT INTO public.user_missions(user_id,mission_id,mes,ano,status,criado_em)
    VALUES ('11111111-1111-4111-8111-111111111111','m'||m||'-1',m,y,'concluida',clock_timestamp());
    RAISE EXCEPTION 'Duplicidade anual aceita.';
  EXCEPTION WHEN unique_violation THEN NULL; END;
END;
$$;
ROLLBACK;
