-- Pulso Verde — endurecimento do esquema do MVP.
-- Aplicar UMA vez, em ambiente isolado após backup/revisão. Não apaga dados.
-- A pré-validação aborta a transação se houver histórico de pontuação não
-- reconciliado ou políticas personalizadas; não assumir que dados legados são válidos.
BEGIN;
LOCK TABLE public.profiles, public.missions, public.user_missions,
  public.badges, public.bracelet_claims, public.donations IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE pontos <> 0 OR streak <> 0)
     OR EXISTS (SELECT 1 FROM public.user_missions WHERE status = 'concluida' OR validada_por IS NOT NULL)
     OR EXISTS (SELECT 1 FROM public.badges) THEN
    RAISE EXCEPTION 'Histórico legado de pontuação/progresso exige reconciliação manual antes da migração. Nenhum dado foi apagado.';
  END IF;
  IF EXISTS (SELECT 1 FROM auth.users u WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)) THEN
    RAISE EXCEPTION 'Usuários legados sem perfil exigem revisão antes da migração.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_missions GROUP BY user_id, mission_id HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Missões legadas duplicadas exigem revisão manual antes da migração.';
  END IF;
  -- Não remover automaticamente políticas que não pertencem ao esquema original.
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename IN ('profiles','missions','user_missions','badges','bracelet_claims','donations')
      AND (p.tablename, p.policyname) NOT IN (
        ('profiles','Usuários autenticados podem ver perfis'),
        ('profiles','Usuários podem criar seu próprio perfil'),
        ('profiles','Usuários podem atualizar seu próprio perfil'),
        ('missions','Missões têm leitura pública'),
        ('user_missions','Usuários podem ver suas próprias missões'),
        ('user_missions','Usuários podem gerenciar suas próprias missões'),
        ('badges','Usuários podem ver seus próprios badges'),
        ('badges','Usuários podem registrar badges'),
        ('bracelet_claims','Usuários podem gerenciar seus resgates'),
        ('donations','Usuários podem ver e fazer doações')
      )
  ) THEN
    RAISE EXCEPTION 'Políticas personalizadas encontradas; revise antes de migrar.';
  END IF;
END;
$$;

-- Restrições garantidas no banco, inclusive para escritas administrativas.
ALTER TABLE public.profiles
  ALTER COLUMN pontos SET DEFAULT 0,
  ALTER COLUMN streak SET DEFAULT 0,
  ALTER COLUMN ultimo_dia_ativo DROP DEFAULT,
  ALTER COLUMN cidade SET DEFAULT 'Não informada',
  ALTER COLUMN bairro SET DEFAULT 'Não informado',
  ADD CONSTRAINT profiles_points_nonnegative CHECK (pontos >= 0 AND streak >= 0);
ALTER TABLE public.missions
  ADD CONSTRAINT missions_month_number_check CHECK (mes BETWEEN 1 AND 12 AND numero BETWEEN 1 AND 2),
  ADD CONSTRAINT missions_points_check CHECK (pontos = 10),
  ADD CONSTRAINT missions_month_number_unique UNIQUE (mes, numero),
  ADD CONSTRAINT missions_id_month_unique UNIQUE (id, mes);
ALTER TABLE public.user_missions
  ADD CONSTRAINT user_missions_user_mission_unique UNIQUE (user_id, mission_id),
  ADD CONSTRAINT user_missions_catalog_month_fk FOREIGN KEY (mission_id, mes) REFERENCES public.missions(id, mes);
-- MVP: um catálogo de 24 missões, sem novo ciclo anual nesta entrega.
ALTER TABLE public.badges
  ADD CONSTRAINT badges_month_check CHECK (mes BETWEEN 1 AND 12),
  ADD CONSTRAINT badges_user_month_unique UNIQUE (user_id, mes);
ALTER TABLE public.donations
  ADD CONSTRAINT donations_positive_finite CHECK (valor > 0 AND valor < 'Infinity'::numeric);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bracelet_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;

-- Revogar permissões diretas, inclusive TRUNCATE e escrita. Papéis internos
-- da plataforma (por exemplo, service_role) não são modificados.
REVOKE ALL ON TABLE public.profiles, public.missions, public.user_missions,
  public.badges, public.bracelet_claims, public.donations FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Usuários autenticados podem ver perfis" ON public.profiles;
DROP POLICY IF EXISTS "Usuários podem criar seu próprio perfil" ON public.profiles;
DROP POLICY IF EXISTS "Usuários podem atualizar seu próprio perfil" ON public.profiles;
DROP POLICY IF EXISTS "Missões têm leitura pública" ON public.missions;
DROP POLICY IF EXISTS "Usuários podem ver suas próprias missões" ON public.user_missions;
DROP POLICY IF EXISTS "Usuários podem gerenciar suas próprias missões" ON public.user_missions;
DROP POLICY IF EXISTS "Usuários podem ver seus próprios badges" ON public.badges;
DROP POLICY IF EXISTS "Usuários podem registrar badges" ON public.badges;
DROP POLICY IF EXISTS "Usuários podem gerenciar seus resgates" ON public.bracelet_claims;
DROP POLICY IF EXISTS "Usuários podem ver e fazer doações" ON public.donations;

GRANT SELECT ON TABLE public.missions TO anon, authenticated;
GRANT SELECT ON TABLE public.profiles, public.user_missions, public.badges,
  public.bracelet_claims, public.donations TO authenticated;
CREATE POLICY profiles_read_own ON public.profiles FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
CREATE POLICY missions_read_catalog ON public.missions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY user_missions_read_own ON public.user_missions FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY badges_read_own ON public.badges FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY bracelet_claims_read_own ON public.bracelet_claims FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY donations_read_own ON public.donations FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Trigger de cadastro: dados de metadados não concedem privilégios ou pontos.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, nome, cidade, bairro, consentimento_lgpd, pontos, streak, ultimo_dia_ativo)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'nome'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(btrim(NEW.raw_user_meta_data->>'name'), ''),
      NULLIF(split_part(NEW.email, '@', 1), ''), 'Participante'),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'cidade'), ''), 'Não informada'),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'bairro'), ''), 'Não informado'),
    COALESCE(NEW.raw_user_meta_data->'consentimento_lgpd' = 'true'::jsonb, false),
    0, 0, NULL
  ) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Leitura consistente do perfil e progresso na mesma consulta (RLS do invocador).
CREATE FUNCTION public.get_my_progress()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'profile', jsonb_build_object('id', p.id, 'nome', p.nome, 'cidade', p.cidade,
      'bairro', p.bairro, 'pontos', p.pontos, 'streak', p.streak),
    'missions', COALESCE((SELECT jsonb_object_agg(mission_id, status) FROM public.user_missions WHERE user_id = p.id), '{}'::jsonb),
    'actions_completed', (SELECT count(*)::integer FROM public.user_missions WHERE user_id = p.id AND status = 'concluida')
  ) FROM public.profiles p WHERE p.id = (SELECT auth.uid());
$$;
REVOKE ALL ON FUNCTION public.get_my_progress() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_progress() TO authenticated;

-- A única escrita de progresso disponível ao cliente é uma RPC. Ela recebe
-- somente o ID da missão, usa auth.uid() e serializa as conclusões por perfil.
-- A autodeclaração não prova a ação física; validação comunitária é futura.
CREATE FUNCTION public.complete_mission(p_mission_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_mission public.missions%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_status text;
  v_now timestamptz;
  v_day date;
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
  SELECT status INTO v_status FROM public.user_missions WHERE user_id = v_user AND mission_id = v_mission.id;
  IF v_status = 'concluida' THEN
    v_already := true;
  ELSE
    INSERT INTO public.user_missions (user_id, mission_id, mes, status, criado_em)
      VALUES (v_user, v_mission.id, v_mission.mes, 'concluida', v_now)
    ON CONFLICT (user_id, mission_id) DO UPDATE SET status = 'concluida', criado_em = EXCLUDED.criado_em;
    v_won := v_mission.pontos;
    IF (SELECT count(*) FROM public.user_missions WHERE user_id = v_user AND mes = v_mission.mes AND status = 'concluida') = 2 THEN
      INSERT INTO public.badges (user_id, mes, ano) VALUES (v_user, v_mission.mes, EXTRACT(YEAR FROM v_day)::integer)
        ON CONFLICT (user_id, mes) DO NOTHING;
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
    INTO v_completed, v_snapshot FROM public.user_missions WHERE user_id = v_user;
  RETURN jsonb_build_object('mission_id', v_mission.id, 'points_won', v_won,
    'bonus_won', v_bonus, 'already_completed', v_already,
    'points_total', v_profile.pontos, 'streak', v_profile.streak,
    'actions_completed', v_completed, 'missions', v_snapshot);
END;
$$;
REVOKE ALL ON FUNCTION public.complete_mission(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_mission(text) TO authenticated;
COMMIT;
