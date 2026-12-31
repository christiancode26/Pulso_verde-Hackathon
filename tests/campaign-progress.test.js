import test from 'node:test'
import assert from 'node:assert/strict'
import {
  campaignDate, parseCampaignDate, monthProgress, earnedBadges, milestoneProgress,
  completedMissions, restoreDemoProgress, concludeDemoMission, displayedStreak, nextStreak,
} from '../src/data/campaignProgress.js'
import { getMissionsByMonth, MISSIONS } from '../src/data/missions.js'

const cycle = parseCampaignDate('2026-04-15')
const completeMonth = month => ({ ['m'+month+'-1']: 'concluida', ['m'+month+'-2']: 'concluida' })

test('calendar uses São Paulo, including December-to-January UTC boundary', () => {
  assert.deepEqual(campaignDate(new Date('2027-01-01T02:59:59Z')), parseCampaignDate('2026-12-31'))
  assert.deepEqual(campaignDate(new Date('2027-01-01T03:00:00Z')), parseCampaignDate('2027-01-01'))
})

test('month changes only on local midnight even when UTC is already in the new month', () => {
  assert.equal(campaignDate(new Date('2026-05-01T02:59:59Z')).month, 4)
  assert.equal(campaignDate(new Date('2026-05-01T03:00:00Z')).month, 5)
})

test('strict dates reject impossible days and accept leap days', () => {
  assert.equal(parseCampaignDate('2028-02-29').day, 29)
  for (const date of ['2027-02-29', '2026-04-31', '2026-13-01', '2026-4-15', '0000-01-01', null]) {
    assert.throws(() => parseCampaignDate(date))
  }
})

test('exactly two missions per campaign, 24 unique IDs', () => {
  assert.equal(new Set(MISSIONS.map(item => item.id)).size, 24)
  for (let m = 1; m <= 12; m++) assert.equal(getMissionsByMonth(m).length, 2)
})

test('past incomplete, current, future and earned months have distinct states', () => {
  const missions = { ...completeMonth(1), 'm2-1': 'concluida' }
  const badges = earnedBadges(missions)
  assert.deepEqual(monthProgress(1, cycle, missions, badges), { month:1, completed:2, total:2, status:'concluido' })
  assert.deepEqual(monthProgress(2, cycle, missions, badges), { month:2, completed:1, total:2, status:'encerrado' })
  assert.equal(monthProgress(3, cycle, missions, badges).status, 'encerrado')
  assert.equal(monthProgress(4, cycle, missions, badges).status, 'andamento')
  assert.equal(monthProgress(5, cycle, missions, badges).status, 'futuro')
})

test('partial or in-validation missions do not earn a badge', () => {
  const missions = { 'm1-1':'concluida', 'm1-2':'em_validacao', 'fake':'concluida' }
  assert.deepEqual(earnedBadges(missions), [])
  assert.equal(completedMissions(missions), 1)
})

test('first, sixth and twelfth milestone depend on distinct completed months', () => {
  let rewards = milestoneProgress([1,1,2])
  assert.deepEqual(rewards.map(item => [item.target,item.earned,item.remaining]), [[3,false,1],[6,false,4],[12,false,10]])
  rewards = milestoneProgress([7,1,4,2,3,6])
  assert.deepEqual(rewards.map(item => [item.earned,item.month,item.remaining]), [[true,3,0],[true,7,0],[false,null,6]])
  assert.equal(milestoneProgress(Array.from({length:12},(_,i)=>i+1))[2].month,12)
})

test('milestone uses chronological month of count reached, not fixed month', () => {
  const reward = milestoneProgress([2,5,8])[0]
  assert.deepEqual(reward,{target:3,earned:true,remaining:0,month:8,achievable:true})
})

test('empty local or old unversioned demo data start with no fake awards', () => {
  assert.deepEqual(restoreDemoProgress({ pontos:380, streak:7 }, cycle),
    {year:2026,points:0,streak:0,lastDay:null,missions:{}})
})

test('demo award only happens in the current month and only once', () => {
  const initial = restoreDemoProgress(null,cycle)
  assert.throws(()=>concludeDemoMission(initial,'m3-1',cycle))
  assert.throws(()=>concludeDemoMission(initial,'m5-1',cycle))
  assert.throws(()=>concludeDemoMission(initial,'fake',cycle))
  const first = concludeDemoMission(initial,'m4-1',cycle)
  assert.equal(first.pointsWon,10)
  assert.equal(first.state.streak,1)
  const retry = concludeDemoMission(first.state,'m4-1',cycle)
  assert.equal(retry.pointsWon,0)
  assert.equal(retry.alreadyCompleted,true)
  assert.deepEqual(retry.state,first.state)
})

test('two completions award 25 total, one emblema and a single daily streak', () => {
  const first = concludeDemoMission(restoreDemoProgress(null,cycle),'m4-1',cycle)
  const second = concludeDemoMission(first.state,'m4-2',cycle)
  assert.equal(second.pointsWon,15)
  assert.equal(second.state.points,25)
  assert.equal(second.state.streak,1)
  assert.deepEqual(earnedBadges(second.state.missions),[4])
  assert.equal(concludeDemoMission(second.state,'m4-2',cycle).pointsWon,0)
})

test('same year progress survives month change but closed campaign cannot be completed', () => {
  const first = concludeDemoMission(restoreDemoProgress(null,cycle),'m4-1',cycle)
  const may = parseCampaignDate('2026-05-01')
  const next = restoreDemoProgress(first.state,may)
  assert.equal(next.points,10)
  assert.equal(next.missions['m4-1'],'concluida')
  assert.throws(()=>concludeDemoMission(next,'m4-2',may))
})

test('year rollover resets annual missions but retains cumulative points and last activity', () => {
  const previous = {year:2026,points:25,streak:2,lastDay:'2026-12-31',missions:completeMonth(12)}
  const january = parseCampaignDate('2027-01-01')
  const reset = restoreDemoProgress(previous,january)
  assert.deepEqual(reset.missions,{})
  assert.equal(reset.year,2027)
  assert.equal(reset.points,25)
  assert.equal(displayedStreak(reset.streak,reset.lastDay,january.date),2)
  const next = concludeDemoMission(reset,'m1-1',january)
  assert.equal(next.state.points,35)
  assert.equal(next.state.streak,3)
})

test('demo state from a later year or malformed local data is not trusted', () => {
  assert.equal(restoreDemoProgress({year:2027,points:999,streak:100,missions:completeMonth(1)},cycle).points,0)
  const state = restoreDemoProgress({year:2026,points:25,streak:1,lastDay:'bad',missions:{...completeMonth(4),...completeMonth(12),foo:'concluida'}},cycle)
  assert.deepEqual(state.missions,completeMonth(4))
  assert.equal(state.streak,0)
})

test('streak expires after a full day missed, increments once per date and crosses leap day', () => {
  assert.equal(displayedStreak(5,'2028-02-28','2028-02-29'),5)
  assert.equal(nextStreak(5,'2028-02-28','2028-02-29'),6)
  assert.equal(nextStreak(6,'2028-02-29','2028-02-29'),6)
  assert.equal(displayedStreak(5,'2028-02-28','2028-03-01'),0)
  assert.equal(nextStreak(5,'2028-02-28','2028-03-01'),1)
})

test('missed campaigns can make a milestone unreachable until the next edition', () => {
  const december = parseCampaignDate('2026-12-01')
  const [three, six, twelve] = milestoneProgress([1,2],december)
  assert.equal(three.achievable,true)
  assert.equal(six.achievable,false)
  assert.equal(twelve.achievable,false)
})
