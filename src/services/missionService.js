import { MISSIONS } from '../data/missions.js'
import { parseCampaignDate, earnedBadges } from '../data/campaignProgress.js'

const STATUSES = ['pendente', 'em_validacao', 'concluida']
const nonnegativeInteger = value => Number.isSafeInteger(value) && value >= 0

function parseProgress(data) {
  const cycle = parseCampaignDate(data?.cycle_date)
  const missions = data.missions
  const completed = data.actions_completed
  if (!missions || typeof missions !== 'object' || Array.isArray(missions) || !nonnegativeInteger(completed)) {
    throw new Error('Resposta de progresso inválida.')
  }
  const entries = Object.entries(missions)
  if (entries.some(([id, status]) => {
    const mission = MISSIONS.find(item => item.id === id)
    return !mission || !STATUSES.includes(status) || (status === 'concluida' && mission.mes > cycle.month)
  }) || entries.filter(([, status]) => status === 'concluida').length !== completed) {
    throw new Error('Resposta de progresso inconsistente.')
  }
  const badges = data.badges
  if (!Array.isArray(badges) || JSON.stringify(badges) !== JSON.stringify(earnedBadges(missions))) {
    throw new Error('Resposta de emblemas inconsistente.')
  }
  return { cycle, missions: Object.fromEntries(entries), badges, actionsCompleted: completed }
}

export async function loadRemoteProgress(client, userId) {
  const { data, error } = await client.rpc('get_my_progress')
  const profile = data?.profile
  if (error || !profile || profile.id !== userId ||
      !nonnegativeInteger(profile.pontos) || !nonnegativeInteger(profile.streak) ||
      ['nome', 'cidade', 'bairro'].some(key => typeof profile[key] !== 'string')) {
    throw new Error('Não foi possível carregar o progresso da conta.')
  }
  return { profile, ...parseProgress(data) }
}

export async function completeRemoteMission(client, missionId, cycle) {
  const mission = MISSIONS.find(item => item.id === missionId)
  if (!mission || !cycle || mission.mes !== cycle.month || !Number.isInteger(cycle.year)) throw new Error('Campanha fora do mês vigente.')
  // O ano é só uma pré-condição; o banco determina o período e os créditos.
  const { data, error } = await client.rpc('complete_mission', { p_mission_id: missionId, p_cycle_year: cycle.year })
  if (error || data?.mission_id !== missionId || ![0, 10, 15].includes(data.points_won) ||
      typeof data.bonus_won !== 'boolean' || typeof data.already_completed !== 'boolean' ||
      data.bonus_won !== (data.points_won === 15) || data.already_completed !== (data.points_won === 0) ||
      !nonnegativeInteger(data.points_total) || data.points_total < data.points_won || !nonnegativeInteger(data.streak)) {
    throw new Error('Não foi possível confirmar a conclusão no servidor. Tente novamente.')
  }
  const progress = parseProgress(data)
  if (progress.cycle.year !== cycle.year || progress.cycle.month !== cycle.month ||
      progress.missions[missionId] !== 'concluida' || (data.bonus_won && !progress.badges.includes(mission.mes))) {
    throw new Error('Resposta de missão inconsistente.')
  }
  return {
    pointsWon: data.points_won, bonusWon: data.bonus_won, alreadyCompleted: data.already_completed,
    pointsTotal: data.points_total, streak: data.streak, ...progress,
  }
}
