import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completeRemoteMission, loadRemoteProgress } from '../src/services/missionService.js'
import { parseCampaignDate } from '../src/data/campaignProgress.js'

const userId = 'account-a'
const cycle = parseCampaignDate('2026-10-15')
const profile = { id: userId, nome: 'Teste', cidade: 'Exemplo', bairro: 'Exemplo', pontos: 0, streak: 0 }
const progress = { profile, missions: {}, badges: [], actions_completed: 0, cycle_date: cycle.date }
const result = {
  mission_id: 'm10-1', points_won: 10, bonus_won: false, already_completed: false,
  points_total: 10, streak: 1, actions_completed: 1, missions: { 'm10-1': 'concluida' }, badges: [], cycle_date: cycle.date,
}
const mock = (data, error = null, calls = []) => ({
  rpc: async (...args) => { calls.push(args); return { data, error } },
})

test('progress is loaded with no identity or date parameter and checks returned account', async () => {
  const calls = []
  assert.deepEqual(await loadRemoteProgress(mock(progress, null, calls), userId), { profile, cycle, missions: {}, badges: [], actionsCompleted: 0 })
  assert.deepEqual(calls, [['get_my_progress']])
  await assert.rejects(loadRemoteProgress(mock(progress), 'account-b'))
})

test('progress failure is not replaced with demo data', async () => {
  await assert.rejects(loadRemoteProgress(mock(null, { message: 'unavailable' }), userId))
  await assert.rejects(loadRemoteProgress(mock({ ...progress, profile: { ...profile, pontos: -1 } }), userId))
})

test('mission sends only ID and expected cycle year; applies authoritative counters', async () => {
  const calls = []
  const actual = await completeRemoteMission(mock(result, null, calls), 'm10-1', cycle)
  assert.deepEqual(calls, [['complete_mission', { p_mission_id: 'm10-1', p_cycle_year: 2026 }]])
  assert.deepEqual(actual, { pointsWon: 10, bonusWon: false, alreadyCompleted: false, pointsTotal: 10,
    streak: 1, actionsCompleted: 1, missions: { 'm10-1': 'concluida' }, badges: [], cycle })
})

test('monthly bonus is represented in the authoritative snapshot', async () => {
  const actual = await completeRemoteMission(mock({ ...result, mission_id: 'm10-2', points_won: 15,
    bonus_won: true, points_total: 25, actions_completed: 2, badges: [10],
    missions: { 'm10-1': 'concluida', 'm10-2': 'concluida' } }), 'm10-2', cycle)
  assert.equal(actual.pointsWon, 15)
  assert.equal(actual.pointsTotal, 25)
  assert.equal(actual.bonusWon, true)
  assert.deepEqual(actual.badges,[10])
})

test('repeated completion returns no additional points', async () => {
  const actual = await completeRemoteMission(mock({ ...result, points_won: 0, already_completed: true }), 'm10-1', cycle)
  assert.equal(actual.pointsWon, 0)
  assert.equal(actual.pointsTotal, 10)
  assert.equal(actual.alreadyCompleted, true)
})

test('RPC error and missing response cannot confirm a mission', async () => {
  await assert.rejects(completeRemoteMission(mock(result, { message: 'unavailable' }), 'm10-1',cycle))
  await assert.rejects(completeRemoteMission(mock(null), 'm10-1',cycle))
})

test('an invalid or unavailable mission ID does not make a remote request', async () => {
  const calls = []
  for (const id of ['', 'invalid', 'm9-1','m11-1']) await assert.rejects(completeRemoteMission(mock(result, null, calls),id,cycle))
  assert.deepEqual(calls, [])
})

test('malformed or inconsistent mission responses are rejected', async () => {
  for (const bad of [
    { mission_id: 'm10-2' }, { points_won: 100 }, { bonus_won: true },
    { already_completed: true }, { points_total: 0 }, { streak: -1 }, { cycle_date:'2027-10-15' },
    { cycle_date:'2026-11-01' }, { actions_completed: 2 }, { missions: { 'm10-1': 'pendente' }, actions_completed: 0 },
    { missions: [] }, { missions: { 'm10-1': 'unknown' } }, { badges:[10] }, { badges:null }, { cycle_date:'invalid' },
  ]) await assert.rejects(completeRemoteMission(mock({ ...result, ...bad }), 'm10-1',cycle))
})

test('inconsistent loaded progress fails closed', async () => {
  for (const bad of [
    { actions_completed: 1 }, { missions: { 'm10-1': 'unknown' } },
    { profile: { ...profile, streak: 1.5 } }, { profile: { ...profile, bairro: null } },
    { missions:{'m11-1':'concluida'},actions_completed:1 }, { badges:[1] }, { cycle_date:'2026-02-30' },
  ]) await assert.rejects(loadRemoteProgress(mock({ ...progress, ...bad }), userId))
})

test('new cycle can have cumulative points with no current missions/emblems', async () => {
  const actual = await loadRemoteProgress(mock({...progress,cycle_date:'2027-01-01',profile:{...profile,pontos:300}}),userId)
  assert.equal(actual.cycle.year,2027)
  assert.equal(actual.profile.pontos,300)
  assert.deepEqual(actual.badges,[])
})

test('two completed missions without matching badge are inconsistent', async () => {
  const data={...progress,missions:{'m10-1':'concluida','m10-2':'concluida'},actions_completed:2}
  await assert.rejects(loadRemoteProgress(mock(data),userId))
})
