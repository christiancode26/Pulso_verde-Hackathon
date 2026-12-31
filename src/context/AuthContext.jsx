import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase, authMode, isDemoMode, isSupabaseConfigured } from '../lib/supabase'
import { getMissionsByMonth, BONUS_POINTS_MONTH_COMPLETED } from '../data/missions'
import {
  DEMO_USER, DEMO_SESSION_KEY, DEMO_PROFILE_KEY, DEMO_MISSIONS_KEY,
  clearLegacyStorage, getDemoUser, getSessionUser, readStorage, writeStorage,
} from '../lib/authMode'

const AuthContext = createContext({})

const DEFAULT_PROFILE = {
  nome: 'Lucas Mendes',
  cidade: 'São Paulo',
  bairro: 'Vila Mariana',
  pontos: 380,
  streak: 7,
  nivel: 'Guardião da Gota',
  nivelNumero: 4,
  proximoNivelPontos: 500,
  acoesFeitas: 28,
  vizinhos: 12,
}

const EMPTY_PROFILE = {
  nome: 'Participante', cidade: 'Não informada', bairro: 'Não informado',
  pontos: 0, streak: 0, nivel: 'Participante', nivelNumero: 0,
  proximoNivelPontos: 100, acoesFeitas: 0, vizinhos: 0,
}

const DEFAULT_MISSIONS = {
  'm10-1': 'pendente', 'm10-2': 'pendente',
  'm-banho': 'concluida', 'm-arvore': 'em_validacao',
}

function getStorage() {
  try { return window.localStorage } catch { return null }
}

function loadDemoProfile() {
  const saved = readStorage(getStorage(), DEMO_PROFILE_KEY, {})
  const profile = { ...DEFAULT_PROFILE }
  // Apenas contadores do perfil fictício são restaurados.
  for (const key of ['pontos', 'streak', 'acoesFeitas']) {
    if (Number.isSafeInteger(saved?.[key]) && saved[key] >= 0) profile[key] = saved[key]
  }
  return profile
}

function loadDemoMissions() {
  const saved = readStorage(getStorage(), DEMO_MISSIONS_KEY, DEFAULT_MISSIONS)
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return DEFAULT_MISSIONS
  return Object.fromEntries(Object.entries(saved).filter(([, status]) =>
    ['pendente', 'em_validacao', 'concluida'].includes(status)))
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getDemoUser(getStorage(), authMode))
  const [profile, setProfile] = useState(() => isDemoMode ? loadDemoProfile() : EMPTY_PROFILE)
  const [userMissions, setUserMissions] = useState(() => isDemoMode ? loadDemoMissions() : {})
  const [braceletClaims, setBraceletClaims] = useState([])
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [authNotice, setAuthNotice] = useState('')
  const activeUserId = useRef(null)

  useEffect(() => { clearLegacyStorage(getStorage()) }, [])

  useEffect(() => {
    if (isDemoMode) {
      writeStorage(getStorage(), DEMO_SESSION_KEY, user ? true : null)
    }
  }, [user])

  useEffect(() => {
    if (isDemoMode) {
      const { pontos, streak, acoesFeitas } = profile
      writeStorage(getStorage(), DEMO_PROFILE_KEY, { pontos, streak, acoesFeitas })
      writeStorage(getStorage(), DEMO_MISSIONS_KEY, userMissions)
    }
  }, [profile, userMissions])

  // Mudanças de identidade descartam os dados em memória da conta anterior.
  const applySession = useCallback((session) => {
    const currentUser = getSessionUser(session)
    const id = currentUser?.id ?? null
    if (activeUserId.current !== id) {
      activeUserId.current = id
      setProfile(EMPTY_PROFILE)
      setUserMissions({})
      setBraceletClaims([])
      setLoading(Boolean(id))
    } else if (!id) {
      setLoading(false)
    }
    setUser(currentUser)
  }, [])

  const fetchProfile = async (userId, isActive = () => true) => {
    if (!userId || !isSupabaseConfigured) return
    const isCurrent = () => isActive() && activeUserId.current === userId
    try {
      const [{ data, error }, { data: missions, error: missionError }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).single(),
        supabase.from('user_missions').select('*').eq('user_id', userId),
      ])
      if (!isCurrent()) return
      if (error) console.warn('Não foi possível carregar o perfil.')
      if (missionError) console.warn('Não foi possível carregar as missões.')
      if (data && !error) {
        setProfile({ ...EMPTY_PROFILE, nome: data.nome || EMPTY_PROFILE.nome,
          cidade: data.cidade || EMPTY_PROFILE.cidade, bairro: data.bairro || EMPTY_PROFILE.bairro,
          pontos: data.pontos ?? 0, streak: data.streak ?? 0 })
      }
      if (!missionError) {
        setUserMissions(Object.fromEntries((missions || []).map(m => [m.mission_id, m.status])))
      }
    } catch {
      if (isCurrent()) console.warn('Não foi possível carregar os dados da conta.')
    }
  }

  useEffect(() => {
    if (!isSupabaseConfigured) return
    // O SDK emite INITIAL_SESSION, SIGNED_IN, SIGNED_OUT e atualizações.
    // O callback é síncrono; consultas ao banco ficam no efeito separado.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => applySession(session)
    )
    return () => subscription.unsubscribe()
  }, [applySession])

  const userId = user?.id
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return
    let active = true
    fetchProfile(userId, () => active).finally(() => {
      if (active && activeUserId.current === userId) setLoading(false)
    })
    return () => { active = false }
  }, [userId])

  const enterDemo = () => {
    if (!isDemoMode) throw new Error('A demonstração não está disponível neste ambiente.')
    setUser(DEMO_USER)
  }

  const requireSupabase = () => {
    if (!isSupabaseConfigured) throw new Error('Autenticação indisponível neste ambiente.')
  }

  const signInWithPassword = async (email, password) => {
    requireSupabase()
    setAuthNotice('')
    if (!email || !password) throw new Error('Informe seu e-mail e senha para entrar.')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (!getSessionUser(data?.session)) throw new Error('Não foi possível iniciar uma sessão.')
    applySession(data.session)
    return data
  }

  const signUp = async ({ email, password, nome, cidade, bairro, consentimento_lgpd }) => {
    requireSupabase()
    setAuthNotice('')
    if (!email || !password || !nome || !cidade || !bairro || !consentimento_lgpd) {
      throw new Error('Preencha todos os campos obrigatórios e aceite o consentimento.')
    }
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { nome, cidade, bairro, consentimento_lgpd } },
    })
    if (error) throw error
    // O cadastro pode exigir confirmação. O trigger do esquema cria o perfil.
    // Somente uma sessão retornada pelo SDK libera o acesso.
    if (getSessionUser(data?.session)) applySession(data.session)
    return data
  }

  const signInWithGoogle = async () => {
    requireSupabase()
    setAuthNotice('')
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google', options: { redirectTo: `${window.location.origin}/home` },
    })
    if (error) throw error
    return data
  }

  const signOut = async () => {
    if (isDemoMode) {
      setUser(null)
      writeStorage(getStorage(), DEMO_SESSION_KEY, null)
      setBraceletClaims([])
      return
    }
    requireSupabase()
    setAuthNotice('')
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) {
      // O SDK pode limpar a sessão local mesmo se a revogação remota falhar.
      // Não recriar a sessão; informar a falha ao usuário na tela de entrada.
      setAuthNotice('Não foi possível confirmar a saída no servidor. A sessão local é gerenciada pelo Supabase.')
      throw error
    }
    applySession(null)
  }

  // Concluir uma missão
  const completeMission = async (mission) => {
    const missionId = typeof mission === 'string' ? mission : mission.id
    const mes = mission?.mes || 10
    const currentMissions = getMissionsByMonth(mes)

    if (userMissions[missionId] === 'concluida') return

    const newMissionsState = {
      ...userMissions,
      [missionId]: 'concluida',
    }
    setUserMissions(newMissionsState)

    const m1 = currentMissions[0]?.id
    const m2 = currentMissions[1]?.id
    const bothCompleted =
      newMissionsState[m1] === 'concluida' && newMissionsState[m2] === 'concluida'

    let pointsToAdd = 10
    let bonusWon = false
    if (bothCompleted && (missionId === m1 || missionId === m2)) {
      pointsToAdd += BONUS_POINTS_MONTH_COMPLETED
      bonusWon = true
    }

    setProfile((prev) => ({
      ...prev,
      pontos: prev.pontos + pointsToAdd,
      streak: prev.streak + 1,
      acoesFeitas: prev.acoesFeitas + 1,
    }))

    if (isSupabaseConfigured && user) {
      try {
        await supabase.from('user_missions').upsert({
          user_id: user.id,
          mission_id: missionId,
          mes: mes,
          status: 'concluida',
          criado_em: new Date().toISOString(),
        })

        await supabase.from('profiles').update({
          pontos: profile.pontos + pointsToAdd,
          streak: profile.streak + 1,
          ultimo_dia_ativo: new Date().toISOString(),
        }).eq('id', user.id)
      } catch (e) {
        console.warn('Erro ao sincronizar com Supabase:', e)
      }
    }

    return { pointsWon: pointsToAdd, bonusWon }
  }

  const addPoints = async (amount = 10) => {
    setProfile((prev) => ({
      ...prev,
      pontos: prev.pontos + amount,
      acoesFeitas: prev.acoesFeitas + 1,
    }))

    if (isSupabaseConfigured && user) {
      try {
        await supabase.from('profiles').update({
          pontos: profile.pontos + amount,
          ultimo_dia_ativo: new Date().toISOString(),
        }).eq('id', user.id)
      } catch (e) {
        console.warn(e)
      }
    }
  }

  const claimBracelet = async (marco, endereco) => {
    const claim = {
      marco,
      endereco,
      status: 'pedida',
      data: new Date().toLocaleDateString('pt-BR'),
    }
    setBraceletClaims((prev) => [...prev, claim])

    if (isSupabaseConfigured && user) {
      try {
        await supabase.from('bracelet_claims').insert({
          user_id: user.id,
          marco,
          endereco,
          status: 'pedida',
        })
      } catch (e) {
        console.warn(e)
      }
    }
    return claim
  }

  const makeDonation = async (valor) => {
    if (isSupabaseConfigured && user) {
      try {
        await supabase.from('donations').insert({
          user_id: user.id,
          valor,
        })
      } catch (e) {
        console.warn(e)
      }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        userMissions,
        loading,
        isAuthenticated: isSupabaseConfigured && Boolean(user),
        hasAccess: Boolean(user),
        isDemoMode,
        authNotice,
        enterDemo,
        completeMission,
        addPoints,
        claimBracelet,
        makeDonation,
        signInWithPassword,
        signUp,
        signInWithGoogle,
        signOut,
        refreshProfile: () => user && fetchProfile(user.id),
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
