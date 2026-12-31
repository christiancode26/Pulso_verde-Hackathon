import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase, authMode, isDemoMode, isSupabaseConfigured } from '../lib/supabase'
import { MISSIONS } from '../data/missions'
import { campaignDate, completedMissions, earnedBadges, displayedStreak, restoreDemoProgress, concludeDemoMission, milestoneProgress } from '../data/campaignProgress'
import { loadRemoteProgress, completeRemoteMission } from '../services/missionService'
import {
  DEMO_USER, DEMO_SESSION_KEY, DEMO_PROGRESS_KEY,
  clearLegacyStorage, getDemoUser, getSessionUser, readStorage, writeStorage,
} from '../lib/authMode'

const AuthContext = createContext({})

const DEFAULT_PROFILE = { nome: 'Lucas Mendes', cidade: 'São Paulo', bairro: 'Vila Mariana', pontos: 0, streak: 0, acoesFeitas: 0 }
const EMPTY_PROFILE = { nome: 'Participante', cidade: 'Não informada', bairro: 'Não informado', pontos: 0, streak: 0, acoesFeitas: 0 }

function getStorage() {
  try { return window.localStorage } catch { return null }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getDemoUser(getStorage(), authMode))
  const [localCycle, setLocalCycle] = useState(campaignDate)
  const [demoState, setDemoState] = useState(() => restoreDemoProgress(
    isDemoMode ? readStorage(getStorage(), DEMO_PROGRESS_KEY, null) : null, campaignDate()))
  const demoRef = useRef(demoState)
  const [remoteProgress, setRemoteProgress] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [authNotice, setAuthNotice] = useState('')
  const [dataNotice, setDataNotice] = useState('')
  const [completingMission, setCompletingMission] = useState(null)
  const activeUserId = useRef(null)
  const sessionEpoch = useRef(0)
  const inFlight = useRef(null)
  const reading = useRef(null)

  const demo = restoreDemoProgress(demoState, localCycle)
  const cycle = isDemoMode ? localCycle : remoteProgress?.cycle ?? localCycle
  const userMissions = isDemoMode ? demo.missions : remoteProgress?.missions ?? {}
  const badges = isDemoMode ? earnedBadges(demo.missions) : remoteProgress?.badges ?? []
  const progressReady = isDemoMode || Boolean(remoteProgress && !dataNotice)
  const profile = isDemoMode ? {
    ...DEFAULT_PROFILE, pontos: demo.points, streak: displayedStreak(demo.streak, demo.lastDay, cycle.date),
    acoesFeitas: completedMissions(demo.missions),
  } : remoteProgress ? { ...EMPTY_PROFILE, ...remoteProgress.profile, acoesFeitas: remoteProgress.actionsCompleted } : EMPTY_PROFILE

  useEffect(() => { clearLegacyStorage(getStorage()) }, [])

  useEffect(() => {
    if (isDemoMode) writeStorage(getStorage(), DEMO_SESSION_KEY, user ? true : null)
  }, [user])

  useEffect(() => {
    if (isDemoMode) writeStorage(getStorage(), DEMO_PROGRESS_KEY, restoreDemoProgress(demoRef.current, localCycle))
  }, [demoState, localCycle])

  const updateDemo = next => {
    demoRef.current = next
    setDemoState(next)
    // Persistir o snapshot completo de uma só vez; nenhum dado vai ao backend.
    writeStorage(getStorage(), DEMO_PROGRESS_KEY, next)
  }

  const applySession = useCallback((session) => {
    const currentUser = getSessionUser(session)
    const id = currentUser?.id ?? null
    if (activeUserId.current !== id) {
      activeUserId.current = id
      sessionEpoch.current += 1
      inFlight.current = null
      reading.current = null
      setCompletingMission(null)
      setDataNotice('')
      setRemoteProgress(null)
      setLoading(Boolean(id))
    } else if (!id) {
      setLoading(false)
    }
    setUser(currentUser)
  }, [])

  const fetchProfile = useCallback(async (userId) => {
    if (!userId || !isSupabaseConfigured || activeUserId.current !== userId || reading.current || inFlight.current) return
    const request = { epoch: sessionEpoch.current, userId }
    reading.current = request
    const isCurrent = () => reading.current === request && activeUserId.current === userId && sessionEpoch.current === request.epoch
    try {
      const result = await loadRemoteProgress(supabase, userId)
      if (isCurrent()) {
        setRemoteProgress(result)
        setDataNotice('')
      }
    } catch {
      if (isCurrent()) setDataNotice('Não foi possível carregar o progresso. Confira a configuração do Supabase e recarregue a página.')
    } finally {
      if (reading.current === request) {
        reading.current = null
        if (activeUserId.current === userId) setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => applySession(session)
    )
    return () => subscription.unsubscribe()
  }, [applySession])

  const userId = user?.id
  useEffect(() => {
    if (isSupabaseConfigured && userId) fetchProfile(userId)
  }, [userId, fetchProfile])

  // Atualiza a data ao voltar para a aba e na virada do dia de São Paulo.
  // A data do servidor continua sendo a autoridade no modo autenticado.
  useEffect(() => {
    let previous = campaignDate().date
    const tick = (force = false) => {
      const next = campaignDate()
      const changed = next.date !== previous
      previous = next.date
      if (changed || force) setLocalCycle(old => old.date === next.date ? old : next)
      if ((changed || force) && isSupabaseConfigured && userId) fetchProfile(userId)
    }
    const onFocus = () => tick(true)
    const onVisible = () => { if (document.visibilityState === 'visible') tick(true) }
    const timer = setInterval(tick, 30000)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [userId, fetchProfile])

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
    if (!catalogMission || !user || !progressReady || catalogMission.mes !== cycle.month) throw new Error('Campanha indisponível.')

    if (isSupabaseConfigured) {
      if (activeUserId.current !== user.id || inFlight.current) throw new Error('Sessão alterada ou operação em andamento.')
      const request = { epoch: sessionEpoch.current, userId: user.id }
      reading.current = null // descarta leituras iniciadas antes desta escrita
      inFlight.current = request
      setCompletingMission(missionId)
      let refresh = false
      try {
        const result = await completeRemoteMission(supabase, missionId, cycle)
        if (sessionEpoch.current !== request.epoch || activeUserId.current !== request.userId) {
          throw new Error('Sessão alterada. Confira seu progresso ao entrar novamente.')
        }
        setRemoteProgress(prev => ({
          cycle: result.cycle, missions: result.missions, badges: result.badges, actionsCompleted: result.actionsCompleted,
          profile: { ...prev.profile, pontos: result.pointsTotal, streak: result.streak },
        }))
        return result
      } catch (error) {
        refresh = true // pode ter ocorrido virada de período ou resposta perdida
        throw error
      } finally {
        if (inFlight.current === request) {
          inFlight.current = null
          setCompletingMission(null)
          if (refresh || campaignDate().date !== cycle.date) fetchProfile(request.userId)
        }
      }
    }

    if (!isDemoMode) throw new Error('Acesso indisponível.')
    const current = campaignDate()
    if (current.year !== cycle.year || current.month !== cycle.month) {
      setLocalCycle(current)
      throw new Error('O mês mudou. Confira a campanha vigente.')
    }
    const result = concludeDemoMission(restoreDemoProgress(demoRef.current, current), missionId, current)
    setLocalCycle(current)
    updateDemo(result.state)
    return result
  }

  // Feed e cenários concedem apenas pontos fictícios, não missões/emblemas/sequência.
  const addPoints = async (amount = 10) => {
    if (!isDemoMode || !user || ![5, 10].includes(amount)) return false
    const current = campaignDate()
    const state = restoreDemoProgress(demoRef.current, current)
    updateDemo({ ...state, points: state.points + amount })
    return true
  }

  // Apenas simulação local, condicionada ao marco da edição apresentada.
  const claimBracelet = async (marco, year) => {
    if (!user || !progressReady || year !== cycle.year ||
        (isDemoMode && campaignDate().year !== year) ||
        !milestoneProgress(badges).some(item => item.target === marco && item.earned)) {
      throw new Error('Marco indisponível nesta edição.')
    }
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
        cycle,
        badges,
        progressReady,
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
