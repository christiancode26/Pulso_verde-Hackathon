-- Execute somente em um banco descartável, com esquema + migração + seed.
-- Os usuários e registros abaixo são fictícios e a transação é revertida.
-- Use uma conexão administrativa local (psql -v ON_ERROR_STOP=1 -f ...).
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('11111111-1111-4111-8111-111111111111', 'test-a@example.invalid', '{"nome":"Conta A","pontos":9000,"streak":99,"consentimento_lgpd":true}'),
  ('22222222-2222-4222-8222-222222222222', 'test-b@example.invalid', '{"nome":"Conta B"}');
DO $$
BEGIN
  IF (SELECT count(*) FROM public.profiles WHERE id IN ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222') AND pontos=0 AND streak=0 AND ultimo_dia_ativo IS NULL) <> 2 THEN
    RAISE EXCEPTION 'Cadastro deve iniciar sem pontuação ou sequência.';
  END IF;
  IF NOT (SELECT consentimento_lgpd FROM public.profiles WHERE id='11111111-1111-4111-8111-111111111111') OR
    (SELECT consentimento_lgpd FROM public.profiles WHERE id='22222222-2222-4222-8222-222222222222') THEN
    RAISE EXCEPTION 'Consentimento deve ser explícito, não inferido.';
  END IF;
END;
$$;
INSERT INTO public.bracelet_claims(user_id,marco,endereco) VALUES ('22222222-2222-4222-8222-222222222222',3,'Endereço fictício');
INSERT INTO public.donations(user_id,valor) VALUES ('22222222-2222-4222-8222-222222222222',10);

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.missions) <> 24 THEN RAISE EXCEPTION 'Catálogo deve ser público.'; END IF;
  BEGIN PERFORM * FROM public.profiles; RAISE EXCEPTION 'Perfil acessível ao anônimo.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.get_my_progress(); RAISE EXCEPTION 'RPC de leitura acessível ao anônimo.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.complete_mission('m10-1'); RAISE EXCEPTION 'RPC acessível ao anônimo.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '', true);
DO $$
BEGIN
  IF public.get_my_progress() IS NOT NULL THEN RAISE EXCEPTION 'Snapshot retornado sem identidade.'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles) THEN RAISE EXCEPTION 'Sessão sem identidade leu perfis.'; END IF;
  BEGIN PERFORM public.complete_mission('m10-1'); RAISE EXCEPTION 'RPC aceitou sessão sem identidade.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
DO $$
DECLARE result jsonb;
BEGIN
  IF (SELECT count(*) FROM public.profiles) <> 1 OR EXISTS (SELECT 1 FROM public.profiles WHERE nome='Conta B') THEN
    RAISE EXCEPTION 'RLS de perfis não isola contas.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.bracelet_claims) OR EXISTS (SELECT 1 FROM public.donations) THEN
    RAISE EXCEPTION 'Dados privados de resgates/doações de outra conta expostos.';
  END IF;
  BEGIN UPDATE public.profiles SET pontos=1000; RAISE EXCEPTION 'Alteração direta de pontos permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.user_missions(user_id,mission_id,mes,status) VALUES ('11111111-1111-4111-8111-111111111111','m10-1',10,'concluida'); RAISE EXCEPTION 'Inserção direta de missão permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.badges(user_id,mes) VALUES ('11111111-1111-4111-8111-111111111111',10); RAISE EXCEPTION 'Inserção direta de badge permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.donations(user_id,valor) VALUES ('11111111-1111-4111-8111-111111111111',1); RAISE EXCEPTION 'Doação simulada gravada como real.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.bracelet_claims(user_id,marco,endereco) VALUES ('11111111-1111-4111-8111-111111111111',3,'fictício'); RAISE EXCEPTION 'Resgate simulado gravado como real.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.missions SET pontos=10; RAISE EXCEPTION 'Alteração do catálogo permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.complete_mission('mission-invalid'); RAISE EXCEPTION 'Missão inexistente aceita.';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  result := public.complete_mission('m10-1');
  IF result->>'points_won' <> '10' OR result->>'points_total' <> '10' OR result->>'streak' <> '1' OR result->>'actions_completed' <> '1' THEN RAISE EXCEPTION 'Primeira conclusão incorreta: %',result; END IF;
  result := public.complete_mission('m10-1');
  IF result->>'points_won' <> '0' OR result->>'already_completed' <> 'true' OR result->>'points_total' <> '10' THEN RAISE EXCEPTION 'Repetição concedeu pontos: %',result; END IF;
  result := public.complete_mission('m10-2');
  IF result->>'points_won' <> '15' OR result->>'points_total' <> '25' OR result->>'bonus_won' <> 'true' OR result->>'streak' <> '1' OR result->>'actions_completed' <> '2' THEN RAISE EXCEPTION 'Bônus mensal ou sequência diária incorretos: %',result; END IF;
  IF (SELECT count(*) FROM public.badges WHERE mes=10) <> 1 THEN RAISE EXCEPTION 'Badge mensal ausente/duplicado.'; END IF;
  result := public.complete_mission('m10-2');
  IF result->>'points_won' <> '0' OR result->>'bonus_won' <> 'false' THEN RAISE EXCEPTION 'Bônus repetido.'; END IF;
  result := public.get_my_progress();
  IF result->'profile'->>'id' <> '11111111-1111-4111-8111-111111111111' OR result->'profile'->>'pontos' <> '25' OR result->>'actions_completed' <> '2' OR result->'missions'->>'m10-1' <> 'concluida' THEN RAISE EXCEPTION 'Snapshot de progresso inconsistente: %', result; END IF;
  IF (SELECT count(*) FROM public.user_missions) <> 2 THEN RAISE EXCEPTION 'Progresso duplicado.'; END IF;
  BEGIN DELETE FROM public.user_missions; RAISE EXCEPTION 'Exclusão direta permitida.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
SELECT set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
DO $$
DECLARE result jsonb;
BEGIN
  IF (SELECT count(*) FROM public.profiles) <> 1 OR EXISTS (SELECT 1 FROM public.profiles WHERE nome='Conta A') OR
    EXISTS (SELECT 1 FROM public.user_missions) OR EXISTS (SELECT 1 FROM public.badges) THEN RAISE EXCEPTION 'Conta B vê dados da conta A.'; END IF;
  IF (SELECT count(*) FROM public.bracelet_claims) <> 1 OR (SELECT count(*) FROM public.donations) <> 1 THEN RAISE EXCEPTION 'Conta B não vê seus registros legados.'; END IF;
  result := public.get_my_progress();
  IF result->'profile'->>'id' <> '22222222-2222-4222-8222-222222222222' OR result->>'actions_completed' <> '0' OR result->'missions' <> '{}'::jsonb THEN RAISE EXCEPTION 'Snapshot de outra conta exposto.'; END IF;
  result := public.complete_mission('m10-1');
  IF result->>'points_total' <> '10' OR result->>'points_won' <> '10' THEN RAISE EXCEPTION 'Missões não são independentes por conta.'; END IF;
END;
$$;
RESET ROLE;
-- Simular datas legadas no fixture administrativo para testar a sequência.
UPDATE public.profiles SET ultimo_dia_ativo=clock_timestamp()-interval '1 day' WHERE id='11111111-1111-4111-8111-111111111111';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
DO $$
DECLARE result jsonb;
BEGIN
  result := public.complete_mission('m9-1');
  IF result->>'streak' <> '2' OR result->>'points_total' <> '35' THEN RAISE EXCEPTION 'Dia seguinte não incrementou corretamente.'; END IF;
END;
$$;
RESET ROLE;
UPDATE public.profiles SET ultimo_dia_ativo=clock_timestamp()-interval '3 days' WHERE id='11111111-1111-4111-8111-111111111111';
SET LOCAL ROLE authenticated;
DO $$
DECLARE result jsonb;
BEGIN
  result := public.complete_mission('m9-2');
  IF result->>'streak' <> '1' OR result->>'points_total' <> '50' THEN RAISE EXCEPTION 'Sequência após intervalo incorreta.'; END IF;
END;
$$;
RESET ROLE;
DO $$
BEGIN
  IF (SELECT pontos FROM public.profiles WHERE id='22222222-2222-4222-8222-222222222222') <> 10 THEN RAISE EXCEPTION 'Pontuação de outra conta alterada.'; END IF;
  BEGIN INSERT INTO public.user_missions(user_id,mission_id,mes,status) VALUES ('11111111-1111-4111-8111-111111111111','m10-1',10,'concluida'); RAISE EXCEPTION 'Restrição de unicidade ausente.';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN INSERT INTO public.user_missions(user_id,mission_id,mes,status) VALUES ('11111111-1111-4111-8111-111111111111','m8-1',9,'pendente'); RAISE EXCEPTION 'Mês divergente do catálogo aceito.';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  BEGIN UPDATE public.profiles SET pontos=-1 WHERE id='11111111-1111-4111-8111-111111111111'; RAISE EXCEPTION 'Pontos negativos aceitos.';
  EXCEPTION WHEN check_violation THEN NULL; END;
END;
$$;
ROLLBACK;
