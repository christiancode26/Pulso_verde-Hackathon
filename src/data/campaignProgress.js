import { MISSIONS, getMissionsByMonth, BONUS_POINTS_MONTH_COMPLETED } from './missions.js'

export const CAMPAIGN_TIME_ZONE = 'America/Sao_Paulo'
export const MILESTONES = Object.freeze([3, 6, 12])
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMPAIGN_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
})

export function parseCampaignDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Data de campanha inválida.')
  const [year, month, day] = value.split('-').map(Number)
  const instant = new Date(value + 'T00:00:00Z')
  if (!year || !Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, 10) !== value) throw new Error('Data de campanha inválida.')
  return { date: value, year, month, day }
}

export function campaignDate(now = new Date()) {
  const parts = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]))
  return parseCampaignDate(`${parts.year.padStart(4, '0')}-${parts.month}-${parts.day}`)
}

const dayIndex = value => Date.parse(value + 'T00:00:00Z') / 86400000
export function displayedStreak(streak, lastDay, today) {
  if (!lastDay) return 0
  const gap = dayIndex(today) - dayIndex(lastDay)
  return gap === 0 || gap === 1 ? streak : 0
}

export function nextStreak(streak, lastDay, today) {
  const current = displayedStreak(streak, lastDay, today)
  return lastDay === today ? Math.max(1, current) : current + 1
}

export function completedMissions(missions) {
  return MISSIONS.filter(item => missions[item.id] === 'concluida').length
}

export function earnedBadges(missions) {
  return Array.from({ length: 12 }, (_, i) => i + 1)
    .filter(month => getMissionsByMonth(month).every(item => missions[item.id] === 'concluida'))
}

export function monthProgress(month, cycle, missions, badges) {
  const completed = getMissionsByMonth(month).filter(item => missions[item.id] === 'concluida').length
  const earned = badges.includes(month)
  return {
    month, completed, total: getMissionsByMonth(month).length,
    status: earned ? 'concluido' : month < cycle.month ? 'encerrado' : month === cycle.month ? 'andamento' : 'futuro',
  }
}

export function milestoneProgress(badges, cycle = null) {
  const months = [...new Set(badges)].filter(m => Number.isInteger(m) && m >= 1 && m <= 12).sort((a, b) => a - b)
  const possible = cycle ? months.length + Array.from({ length: 13 - cycle.month }, (_, i) => cycle.month + i).filter(month => !months.includes(month)).length : 12
  return MILESTONES.map(target => ({
    target, earned: months.length >= target, remaining: Math.max(0, target - months.length),
    month: months[target - 1] ?? null, achievable: possible >= target,
  }))
}

// A demo é exclusivamente local. Histórico v2 sem ano não vira conquistas.
export function restoreDemoProgress(saved, cycle) {
  const safe = saved && Number.isInteger(saved.year) && saved.year > 0 && saved.year <= cycle.year
    && Number.isSafeInteger(saved.points) && saved.points >= 0 && Number.isSafeInteger(saved.streak) && saved.streak >= 0
  if (!safe) return { year: cycle.year, points: 0, streak: 0, lastDay: null, missions: {} }
  let lastDay = null
  // A sequência pode atravessar 31/12 -> 01/01, embora os emblemas sejam anuais.
  try { if (saved.lastDay && parseCampaignDate(saved.lastDay).date <= cycle.date) lastDay = saved.lastDay } catch { /* dados locais inválidos */ }
  const missions = saved.year === cycle.year && saved.missions && typeof saved.missions === 'object' && !Array.isArray(saved.missions)
    ? Object.fromEntries(MISSIONS.filter(item => item.mes <= cycle.month && saved.missions[item.id] === 'concluida').map(item => [item.id, 'concluida']))
    : {}
  return { year: cycle.year, points: saved.points, streak: lastDay ? saved.streak : 0, lastDay, missions }
}

export function concludeDemoMission(state, missionId, cycle) {
  const mission = MISSIONS.find(item => item.id === missionId)
  if (!mission || mission.mes !== cycle.month || state.year !== cycle.year) throw new Error('Campanha fora do mês vigente.')
  if (state.missions[missionId] === 'concluida') return { state, pointsWon: 0, bonusWon: false, alreadyCompleted: true }
  const missions = { ...state.missions, [missionId]: 'concluida' }
  const bonusWon = earnedBadges(missions).includes(mission.mes)
  const pointsWon = mission.pontos + (bonusWon ? BONUS_POINTS_MONTH_COMPLETED : 0)
  return {
    state: { ...state, missions, points: state.points + pointsWon,
      streak: nextStreak(state.streak, state.lastDay, cycle.date), lastDay: cycle.date },
    pointsWon, bonusWon, alreadyCompleted: false,
  }
}
