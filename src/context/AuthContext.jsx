import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase, authMode, isDemoMode, isSupabaseConfigured } from '../lib/supabase'
import { MISSIONS, getMissionsByMonth, BONUS_POINTS_MONTH_COMPLETED } from '../data/missions'
import { loadRemoteProgress, completeRemoteMission } from '../services/missionService'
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
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [authNotice, setAuthNotice] = useState('')
  const [dataNotice, setDataNotice] = useState('')
  const [completingMission, setCompletingMission] = useState(null)
  const activeUserId = useRef(null)
  const sessionEpoch = useRef(0)
  const inFlight = useRef(null)
  const demoMissionsRef = useRef(userMissions)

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
      sessionEpoch.current += 1
      inFlight.current = null
      setCompletingMission(null)
      setDataNotice('')
      setProfile(EMPTY_PROFILE)
      setUserMissions({})
      setLoading(Boolean(id))
    } else if (!id) {
      setLoading(false)
    }
    setUser(currentUser)
  }, [])

  const fetchProfile = async (userId, isActive = () => true) => {
    if (!userId || !isSupabaseConfigured) return
    const epoch = sessionEpoch.current
    const isCurrent = () => isActive() && activeUserId.current === userId && sessionEpoch.current === epoch
    try {
      const { profile: data, missions, actionsCompleted } = await loadRemoteProgress(supabase, userId)
      if (!isCurrent()) return
      setProfile({ ...EMPTY_PROFILE, nome: data.nome || EMPTY_PROFILE.nome,
        cidade: data.cidade || EMPTY_PROFILE.cidade, bairro: data.bairro || EMPTY_PROFILE.bairro,
        pontos: data.pontos, streak: data.streak, acoesFeitas: actionsCompleted })
      setUserMissions(missions)
      setDataNotice('')
    } catch {
      if (isCurrent()) setDataNotice('Não foi possível carregar o progresso. Confira a configuração do Supabase e recarregue a página.')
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

  // Conclusão autodeclarada. Em Supabase, somente a RPC decide e grava o progresso.
  const completeMission = async (mission) => {
    const missionId = typeof mission === 'string' ? mission : mission?.id
    const catalogMission = MISSIONS.find(item => item.id === missionId)
    if (!catalogMission || !user) throw new Error('Missão inválida ou sessão indisponível.')

    if (isSupabaseConfigured) {
      if (activeUserId.current !== user.id) throw new Error('Sessão alterada. Entre novamente.')
      if (inFlight.current) throw new Error('Aguarde a conclusão em andamento.')
      const request = { epoch: sessionEpoch.current, userId: user.id }
      inFlight.current = request
      setCompletingMission(missionId)
      try {
        const result = await completeRemoteMission(supabase, missionId)
        if (sessionEpoch.current !== request.epoch || activeUserId.current !== request.userId) {
          throw new Error('Sessão alterada. Confira seu progresso ao entrar novamente.')
        }
        setUserMissions(result.missions)
        setProfile(prev => ({ ...prev, pontos: result.pointsTotal, streak: result.streak, acoesFeitas: result.actionsCompleted }))
        // Se a leitura inicial falhou, preserve o aviso de perfil até uma recarga.
        return result
      } finally {
        if (inFlight.current === request) {
          inFlight.current = null
          setCompletingMission(null)
        }
      }
    }

    if (!isDemoMode) throw new Error('Acesso indisponível.')
    const previous = demoMissionsRef.current
    if (previous[missionId] === 'concluida') return { pointsWon: 0, bonusWon: false, alreadyCompleted: true }
    const updated = { ...previous, [missionId]: 'concluida' }
    demoMissionsRef.current = updated
    setUserMissions(updated)
    const monthMissions = getMissionsByMonth(catalogMission.mes)
    const bonusWon = monthMissions.length === 2 && monthMissions.every(item => updated[item.id] === 'concluida')
    const pointsWon = catalogMission.pontos + (bonusWon ? BONUS_POINTS_MONTH_COMPLETED : 0)
    setProfile(prev => ({ ...prev, pontos: prev.pontos + pointsWon, streak: prev.streak + 1, acoesFeitas: prev.acoesFeitas + 1 }))
    return { pointsWon, bonusWon, alreadyCompleted: false }
  }

  // Feed e cenários não comprovam uma ação. Pontos extras existem apenas na demo.
  const addPoints = async (amount = 10) => {
    if (!isDemoMode || !user || ![5, 10].includes(amount)) return false
    setProfile(prev => ({ ...prev, pontos: prev.pontos + amount, acoesFeitas: prev.acoesFeitas + 1 }))
    return true
  }

  // Fluxos ilustrativos: sem dados de endereço, recibo ou valor gravados no banco.
  const claimBracelet = async (marco) => {
    if (![3, 6, 12].includes(marco)) throw new Error('Marco inválido.')
    return { simulated: true, marco }
  }

  const makeDonation = async (valor) => {
    if (!Number.isFinite(valor) || valor <= 0) throw new Error('Valor inválido.')
    return { simulated: true, valor }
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
        dataNotice,
        completingMission,
        enterDemo,
        completeMission,
        addPoints,
        claimBracelet,
        makeDonation,
        signInWithPassword,
        signUp,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
