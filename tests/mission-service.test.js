import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completeRemoteMission, loadRemoteProgress } from '../src/services/missionService.js'

const userId = 'account-a'
const profile = { id: userId, nome: 'Teste', cidade: 'Exemplo', bairro: 'Exemplo', pontos: 0, streak: 0 }
const progress = { profile, missions: {}, actions_completed: 0 }
const result = {
  mission_id: 'm10-1', points_won: 10, bonus_won: false, already_completed: false,
  points_total: 10, streak: 1, actions_completed: 1, missions: { 'm10-1': 'concluida' },
}
const mock = (data, error = null, calls = []) => ({
  rpc: async (...args) => { calls.push(args); return { data, error } },
})

test('progress is loaded with no identity parameter and checks the returned account', async () => {
  const calls = []
  assert.deepEqual(await loadRemoteProgress(mock(progress, null, calls), userId), { profile, missions: {}, actionsCompleted: 0 })
  assert.deepEqual(calls, [['get_my_progress']])
  await assert.rejects(loadRemoteProgress(mock(progress), 'account-b'))
})

test('progress failure is not replaced with demo data', async () => {
  await assert.rejects(loadRemoteProgress(mock(null, { message: 'unavailable' }), userId))
  await assert.rejects(loadRemoteProgress(mock({ ...progress, profile: { ...profile, pontos: -1 } }), userId))
})

test('mission sends only the catalog ID and applies authoritative counters', async () => {
  const calls = []
  const actual = await completeRemoteMission(mock(result, null, calls), 'm10-1')
  assert.deepEqual(calls, [['complete_mission', { p_mission_id: 'm10-1' }]])
  assert.deepEqual(actual, { pointsWon: 10, bonusWon: false, alreadyCompleted: false, pointsTotal: 10,
    streak: 1, actionsCompleted: 1, missions: { 'm10-1': 'concluida' } })
})

test('monthly bonus is represented in the authoritative snapshot', async () => {
  const actual = await completeRemoteMission(mock({ ...result, mission_id: 'm10-2', points_won: 15,
    bonus_won: true, points_total: 25, actions_completed: 2,
    missions: { 'm10-1': 'concluida', 'm10-2': 'concluida' } }), 'm10-2')
  assert.equal(actual.pointsWon, 15)
  assert.equal(actual.pointsTotal, 25)
  assert.equal(actual.bonusWon, true)
})

test('repeated completion returns no additional points', async () => {
  const actual = await completeRemoteMission(mock({ ...result, points_won: 0, already_completed: true }), 'm10-1')
  assert.equal(actual.pointsWon, 0)
  assert.equal(actual.pointsTotal, 10)
  assert.equal(actual.alreadyCompleted, true)
})

test('RPC error and missing response cannot confirm a mission', async () => {
  await assert.rejects(completeRemoteMission(mock(result, { message: 'unavailable' }), 'm10-1'))
  await assert.rejects(completeRemoteMission(mock(null), 'm10-1'))
})

test('an invalid mission ID does not make a remote request', async () => {
  const calls = []
  await assert.rejects(completeRemoteMission(mock(result, null, calls), ''))
  assert.deepEqual(calls, [])
})

test('malformed or inconsistent mission responses are rejected', async () => {
  for (const bad of [
    { mission_id: 'm10-2' }, { points_won: 100 }, { bonus_won: true },
    { already_completed: true }, { points_total: 0 }, { streak: -1 },
    { actions_completed: 2 }, { missions: { 'm10-1': 'pendente' }, actions_completed: 0 },
    { missions: [] }, { missions: { 'm10-1': 'unknown' } },
  ]) await assert.rejects(completeRemoteMission(mock({ ...result, ...bad }), 'm10-1'))
})

test('inconsistent loaded progress fails closed', async () => {
  for (const bad of [
    { actions_completed: 1 }, { missions: { 'm10-1': 'unknown' } },
    { profile: { ...profile, streak: 1.5 } }, { profile: { ...profile, bairro: null } },
  ]) await assert.rejects(loadRemoteProgress(mock({ ...progress, ...bad }), userId))
})
