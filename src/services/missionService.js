const STATUSES = ['pendente', 'em_validacao', 'concluida']
const nonnegativeInteger = value => Number.isSafeInteger(value) && value >= 0

function parseMissions(missions, completed) {
  if (!missions || typeof missions !== 'object' || Array.isArray(missions) || !nonnegativeInteger(completed)) {
    throw new Error('Resposta de progresso inválida.')
  }
  const entries = Object.entries(missions)
  if (entries.some(([id, status]) => !id || !STATUSES.includes(status)) || entries.filter(([, status]) => status === 'concluida').length !== completed) {
    throw new Error('Resposta de progresso inconsistente.')
  }
  return Object.fromEntries(entries)
}

export async function loadRemoteProgress(client, userId) {
  const { data, error } = await client.rpc('get_my_progress')
  const profile = data?.profile
  if (error || !profile || profile.id !== userId ||
    !nonnegativeInteger(profile.pontos) || !nonnegativeInteger(profile.streak) ||
    ['nome', 'cidade', 'bairro'].some(key => typeof profile[key] !== 'string')) {
    throw new Error('Não foi possível carregar o progresso da conta.')
  }
  return { profile, missions: parseMissions(data.missions, data.actions_completed), actionsCompleted: data.actions_completed }
}

export async function completeRemoteMission(client, missionId) {
  if (typeof missionId !== 'string' || !missionId.trim()) throw new Error('Missão inválida.')
  // A identidade, pontuação, mês e bônus são determinados exclusivamente no banco.
  const { data, error } = await client.rpc('complete_mission', { p_mission_id: missionId })
  if (error || data?.mission_id !== missionId || ![0, 10, 15].includes(data.points_won) ||
      typeof data.bonus_won !== 'boolean' || typeof data.already_completed !== 'boolean' ||
      data.bonus_won !== (data.points_won === 15) || data.already_completed !== (data.points_won === 0) ||
      !nonnegativeInteger(data.points_total) || data.points_total < data.points_won || !nonnegativeInteger(data.streak)) {
    throw new Error('Não foi possível confirmar a conclusão no servidor. Tente novamente.')
  }
  const missions = parseMissions(data.missions, data.actions_completed)
  if (missions[missionId] !== 'concluida') throw new Error('Resposta de missão inconsistente.')
  return {
    pointsWon: data.points_won, bonusWon: data.bonus_won, alreadyCompleted: data.already_completed,
    pointsTotal: data.points_total, streak: data.streak, actionsCompleted: data.actions_completed, missions,
  }
}
