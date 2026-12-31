-- Pulso Verde — criação das tabelas em um projeto Supabase NOVO e isolado.
-- Ordem obrigatória para o esquema atual: schema.sql -> migrations/20261231_harden_integrity.sql
-- -> migrations/20261231160000_annual_campaigns.sql -> seed.sql. Veja supabase/README.md.
-- As tabelas permanecem sem acesso de cliente até a migração.
-- Em uma instalação existente, use a migração após backup e revisão.
BEGIN;

-- 1. Tabela profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  cidade TEXT NOT NULL DEFAULT 'Não informada',
  bairro TEXT NOT NULL DEFAULT 'Não informado',
  pontos INTEGER DEFAULT 0 NOT NULL,
  streak INTEGER DEFAULT 0 NOT NULL,
  ultimo_dia_ativo TIMESTAMPTZ,
  consentimento_lgpd BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabela missions (catálogo das 24 missões do ano)
CREATE TABLE IF NOT EXISTS public.missions (
  id TEXT PRIMARY KEY,
  mes INTEGER NOT NULL,
  numero INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT NOT NULL,
  eixo TEXT NOT NULL,
  pontos INTEGER DEFAULT 10 NOT NULL
);

-- 3. Tabela user_missions (progresso do usuário)
CREATE TABLE IF NOT EXISTS public.user_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  mission_id TEXT REFERENCES public.missions(id) ON DELETE CASCADE NOT NULL,
  mes INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_validacao', 'concluida')),
  foto_url TEXT,
  validada_por UUID REFERENCES public.profiles(id),
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabela badges (emblemas conquistados pelo usuário)
CREATE TABLE IF NOT EXISTS public.badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  mes INTEGER NOT NULL,
  ano INTEGER NOT NULL DEFAULT 2026,
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, mes, ano)
);

-- 5. Tabela bracelet_claims (resgate de pulseiras físicas)
CREATE TABLE IF NOT EXISTS public.bracelet_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  marco INTEGER NOT NULL CHECK (marco IN (3, 6, 12)),
  status TEXT NOT NULL DEFAULT 'pedida' CHECK (status IN ('disponivel', 'pedida', 'em_producao', 'enviada')),
  endereco TEXT NOT NULL,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Tabela donations (simulada no MVP)
CREATE TABLE IF NOT EXISTS public.donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  valor NUMERIC NOT NULL,
  destino TEXT DEFAULT 'Mudas e arborização comunitária',
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- Fechar acesso por padrão até instalar as políticas e a RPC versionadas.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bracelet_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profiles, public.missions, public.user_missions,
  public.badges, public.bracelet_claims, public.donations FROM PUBLIC, anon, authenticated;
COMMIT;
