-- Pulso Verde — calendário anual e janela de conclusão mensal.
-- Executar uma única vez DEPOIS de 20261231_harden_integrity.sql.
-- Bloqueia tabelas e preserva os registros; dados ambíguos exigem reconciliação.
BEGIN;
LOCK TABLE public.profiles, public.missions, public.user_missions, public.badges IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  -- A RPC anterior permitia concluir missões fora do mês. Não inventar
  -- uma data de conclusão nem transportar créditos para uma edição errada.
  IF EXISTS (SELECT 1 FROM public.user_missions
    WHERE criado_em IS NULL OR NOT isfinite(criado_em)
      OR (status = 'concluida' AND
        (EXTRACT(MONTH FROM criado_em AT TIME ZONE 'America/Sao_Paulo') <> mes OR criado_em > clock_timestamp()))) THEN
    RAISE EXCEPTION 'Datas de missões legadas incompatíveis com a campanha; reconcilie antes da migração.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.badges b
    WHERE b.ano NOT BETWEEN 1 AND 9999 OR
      (SELECT count(*) FROM public.user_missions m WHERE m.user_id = b.user_id AND m.mes = b.mes
        AND m.status = 'concluida' AND EXTRACT(YEAR FROM m.criado_em AT TIME ZONE 'America/Sao_Paulo') = b.ano) <> 2)
    OR EXISTS (SELECT 1 FROM (
      SELECT user_id, mes, EXTRACT(YEAR FROM criado_em AT TIME ZONE 'America/Sao_Paulo') AS ano
      FROM public.user_missions WHERE status = 'concluida' GROUP BY 1, 2, 3 HAVING count(*) = 2
    ) m WHERE NOT EXISTS (SELECT 1 FROM public.badges b
      WHERE b.user_id = m.user_id AND b.mes = m.mes AND b.ano = m.ano)) THEN
    RAISE EXCEPTION 'Emblemas legados incompatíveis com as conclusões; reconcilie antes da migração.';
  END IF;
END;
$$;

ALTER TABLE public.user_missions ADD COLUMN ano integer;
UPDATE public.user_missions SET ano = EXTRACT(YEAR FROM criado_em AT TIME ZONE 'America/Sao_Paulo')::integer;
ALTER TABLE public.user_missions
  ALTER COLUMN ano SET NOT NULL,
  ALTER COLUMN criado_em SET NOT NULL,
  DROP CONSTRAINT user_missions_user_mission_unique,
  ADD CONSTRAINT user_missions_user_year_mission_unique UNIQUE(user_id, ano, mission_id),
  ADD CONSTRAINT user_missions_year_check CHECK (ano BETWEEN 1 AND 9999),
  ADD CONSTRAINT user_missions_completion_period_check CHECK (
    status <> 'concluida' OR (isfinite(criado_em)
      AND EXTRACT(YEAR FROM criado_em AT TIME ZONE 'America/Sao_Paulo') = ano
      AND EXTRACT(MONTH FROM criado_em AT TIME ZONE 'America/Sao_Paulo') = mes)
  );
ALTER TABLE public.badges
  DROP CONSTRAINT badges_user_month_unique,
  ALTER COLUMN ano DROP DEFAULT,
  ADD CONSTRAINT badges_year_check CHECK (ano BETWEEN 1 AND 9999);
-- UNIQUE(user_id, mes, ano) do esquema original continua ativo.

-- A data oficial da edição é fornecida pelo servidor. Pontos acumulados
-- são vitalícios; missões e emblemas do snapshot pertencem ao ano vigente.
CREATE OR REPLACE FUNCTION public.get_my_progress()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  WITH calendar AS (SELECT (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date AS today)
  SELECT jsonb_build_object(
    'cycle_date', c.today,
    'profile', jsonb_build_object('id', p.id, 'nome', p.nome, 'cidade', p.cidade,
      'bairro', p.bairro, 'pontos', p.pontos, 'streak',
      CASE WHEN (p.ultimo_dia_ativo AT TIME ZONE 'America/Sao_Paulo')::date IN (c.today, c.today - 1)
        THEN p.streak ELSE 0 END),
    'missions', COALESCE((SELECT jsonb_object_agg(mission_id, status) FROM public.user_missions
      WHERE user_id = p.id AND ano = EXTRACT(YEAR FROM c.today)), '{}'::jsonb),
    'badges', COALESCE((SELECT jsonb_agg(mes ORDER BY mes) FROM public.badges
      WHERE user_id = p.id AND ano = EXTRACT(YEAR FROM c.today)), '[]'::jsonb),
    'actions_completed', (SELECT count(*)::integer FROM public.user_missions
      WHERE user_id = p.id AND ano = EXTRACT(YEAR FROM c.today) AND status = 'concluida')
  ) FROM public.profiles p CROSS JOIN calendar c WHERE p.id = (SELECT auth.uid());
$$;
REVOKE ALL ON FUNCTION public.get_my_progress() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_progress() TO authenticated;

-- Remover a assinatura antiga para impedir que um cliente desatualizado
-- contorne a janela mensal. O ano solicitado é uma pré-condição, não autoridade.
DROP FUNCTION public.complete_mission(text);
CREATE FUNCTION public.complete_mission(p_mission_id text, p_cycle_year integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_mission public.missions%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_status text;
  v_now timestamptz;
  v_day date;
  v_year integer;
  v_badges jsonb;
  v_last_day date;
  v_won integer := 0;
  v_bonus boolean := false;
  v_already boolean := false;
  v_completed integer;
  v_snapshot jsonb;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Sessão autenticada obrigatória.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_mission FROM public.missions WHERE id = p_mission_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Missão inexistente no catálogo.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Perfil não encontrado.' USING ERRCODE = '22023';
  END IF;
  v_now := clock_timestamp();
  v_day := (v_now AT TIME ZONE 'America/Sao_Paulo')::date;
  v_year := EXTRACT(YEAR FROM v_day)::integer;
  IF p_cycle_year IS DISTINCT FROM v_year OR v_mission.mes <> EXTRACT(MONTH FROM v_day) THEN
    RAISE EXCEPTION 'Campanha fora da janela do mês vigente.' USING ERRCODE = '22023';
  END IF;
  SELECT status INTO v_status FROM public.user_missions WHERE user_id = v_user AND ano = v_year AND mission_id = v_mission.id;
  IF v_status = 'concluida' THEN
    v_already := true;
  ELSE
    INSERT INTO public.user_missions (user_id, mission_id, mes, ano, status, criado_em)
      VALUES (v_user, v_mission.id, v_mission.mes, v_year, 'concluida', v_now)
    ON CONFLICT (user_id, ano, mission_id) DO UPDATE SET status = 'concluida', criado_em = EXCLUDED.criado_em;
    v_won := v_mission.pontos;
    IF (SELECT count(*) FROM public.user_missions WHERE user_id = v_user AND ano = v_year AND mes = v_mission.mes AND status = 'concluida') = 2 THEN
      INSERT INTO public.badges (user_id, mes, ano) VALUES (v_user, v_mission.mes, v_year)
        ON CONFLICT (user_id, mes, ano) DO NOTHING;
      IF FOUND THEN
        v_bonus := true;
        v_won := v_won + 5;
      END IF;
    END IF;
    v_last_day := (v_profile.ultimo_dia_ativo AT TIME ZONE 'America/Sao_Paulo')::date;
    UPDATE public.profiles SET
      pontos = pontos + v_won,
      streak = CASE
        WHEN streak = 0 OR v_last_day IS NULL THEN 1
        WHEN v_last_day = v_day THEN streak
        WHEN v_last_day = v_day - 1 THEN streak + 1
        ELSE 1
      END,
      ultimo_dia_ativo = v_now, updated_at = v_now
    WHERE id = v_user RETURNING * INTO v_profile;
  END IF;
  SELECT count(*) FILTER (WHERE status = 'concluida')::integer,
    COALESCE(jsonb_object_agg(mission_id, status), '{}'::jsonb)
    INTO v_completed, v_snapshot FROM public.user_missions WHERE user_id = v_user AND ano = v_year;
  SELECT COALESCE(jsonb_agg(mes ORDER BY mes), '[]'::jsonb) INTO v_badges FROM public.badges WHERE user_id = v_user AND ano = v_year;
  RETURN jsonb_build_object('mission_id', v_mission.id, 'points_won', v_won,
    'bonus_won', v_bonus, 'already_completed', v_already,
    'cycle_date', v_day, 'points_total', v_profile.pontos,
    'streak', CASE WHEN (v_profile.ultimo_dia_ativo AT TIME ZONE 'America/Sao_Paulo')::date IN (v_day, v_day - 1) THEN v_profile.streak ELSE 0 END,
    'actions_completed', v_completed, 'missions', v_snapshot, 'badges', v_badges);
END;
$$;
REVOKE ALL ON FUNCTION public.complete_mission(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_mission(text, integer) TO authenticated;
COMMIT;
