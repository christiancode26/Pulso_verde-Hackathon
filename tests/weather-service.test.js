import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveLocation, parseDailyForecast, buildForecastIndicators, fetchWeatherForecast, buildAlertShareText } from '../src/services/weatherService.js'
import { ALERTS, getSimulatedAlerts } from '../src/data/alerts.js'

const loc = { name: 'São Paulo', admin1: 'São Paulo', country_code: 'BR', feature_code: 'PPLA', latitude: -23.55, longitude: -46.63 }
const date = i => `2026-12-${String(i+1).padStart(2,'0')}`
function payload(temperatures = [25, 26], rains = temperatures.map(() => 0)) {
  return { daily_units: { temperature_2m_max: '°C', precipitation_sum: 'mm' },
    daily: { time: temperatures.map((_,i)=>date(i)), temperature_2m_max: temperatures, precipitation_sum: rains } }
}
const days = (temps, rains) => parseDailyForecast(payload(temps,rains))
const ids = values => values.map(x=>x.id)
const response = (data, ok = true) => ({ ok, json: async () => data })
function mockFetch(geo, forecast) {
  const calls = []
  return { calls, fetchImpl: async (url, options) => {
    calls.push({ url: new URL(url), signal: options.signal })
    return calls.length === 1 ? response(geo) : response(forecast)
  } }
}

test('localidade brasileira exata, acentos e estado na consulta', () => {
  assert.equal(resolveLocation([loc], 'Sao Paulo, São Paulo').city, 'São Paulo, São Paulo, Brasil')
})
test('descarta outros países, divisões administrativas e correspondências parciais', () => {
  assert.equal(resolveLocation([{...loc,country_code:'PT'}, {...loc,feature_code:'ADM1'}, {...loc,name:'São Paulo do Norte'}], 'São Paulo').reason,'city-not-found')
})
test('localidades homônimas não são selecionadas arbitrariamente', () => {
  assert.equal(resolveLocation([loc,{...loc,admin1:'Outro estado',latitude:-20}], 'São Paulo').reason,'ambiguous-city')
})
test('coordenadas inválidas e ausência de resultados são rejeitadas', () => {
  assert.equal(resolveLocation([{...loc,latitude:100}], 'São Paulo').reason, 'city-not-found')
  assert.equal(resolveLocation(null,'São Paulo').reason,'city-not-found')
})
test('valida unidades, datas e valores da previsão diária', () => {
  const data = days([35, 34],[30, 0])
  assert.deepEqual(data,[{date:date(0),temperature:35,rain:30},{date:date(1),temperature:34,rain:0}])
})
test('não inventa temperatura ou chuva quando dados estão ausentes', () => {
  assert.equal(parseDailyForecast({}),null)
  assert.equal(parseDailyForecast(payload([null,25],[0,0])),null)
  assert.equal(parseDailyForecast(payload([25,25],[0,null])),null)
  assert.equal(parseDailyForecast(payload([25,25],[0])),null)
})
test('unidades diferentes, números inválidos e precipitação negativa falham', () => {
  const wrong = payload(); wrong.daily_units.precipitation_sum='inch'
  assert.equal(parseDailyForecast(wrong),null)
  assert.equal(parseDailyForecast(payload([Infinity],[0])),null)
  assert.equal(parseDailyForecast(payload([25],[-1])),null)
})
test('datas inexistentes, saltos e duplicatas não geram previsão', () => {
  for (const time of [['2026-02-30','2026-03-01'],[date(0),date(2)],[date(0),date(0)]]) {
    const data=payload();data.daily.time=time;assert.equal(parseDailyForecast(data),null)
  }
})
test('sem limiar atingido: lista vazia, nunca preenchida com mocks', () => {
  assert.deepEqual(buildForecastIndicators(days([34.9,25],[29.9,0]),'Cidade'),[])
})
test('limiares de calor: 35°C amarelo e 38°C vermelho, sem diagnosticar onda de calor', () => {
  const yellow=buildForecastIndicators(days([35],[0]),'Cidade')[0]
  const red=buildForecastIndicators(days([38],[0]),'Cidade')[0]
  assert.equal(yellow.nivel,'amarelo');assert.equal(red.nivel,'vermelho');assert.equal(red.source,'forecast')
  assert.match(red.descricao,/não determina uma onda de calor/)
})
test('precipitação diária de 30 mm gera indicador, não confirma enchente', () => {
  const rain=buildForecastIndicators(days([25],[30]),'Cidade')[0]
  assert.equal(rain.id,'forecast-rain');assert.match(rain.descricao,/não confirma/);assert.equal(rain.horario,'01/12/2026')
})
test('três dias chuvosos dispersos não contam como sequência', () => {
  assert(!ids(buildForecastIndicators(days([25,25,25,25,25],[6,0,6,0,6]),'Cidade')).includes('forecast-wet-sequence'))
})
test('três dias consecutivos com chuva mostram o período correto', () => {
  const a=buildForecastIndicators(days([25,25,25,25,25],[0,6,7,8,0]),'Cidade').find(x=>x.id==='forecast-wet-sequence')
  assert.equal(a.horario,'02/12/2026 a 04/12/2026');assert.match(a.descricao,/Não mede o solo/)
})
test('10 dias secos não satisfazem o limiar original de mais de 10 dias', () => {
  assert.deepEqual(buildForecastIndicators(days(Array(10).fill(25),Array(10).fill(0)),'Cidade'),[])
})
test('11 dias previstos sem chuva geram indicador com datas e sem diagnóstico de seca', () => {
  const a=buildForecastIndicators(days(Array(11).fill(25),Array(11).fill(0)),'Cidade')[0]
  assert.equal(a.id,'forecast-dry-sequence');assert.equal(a.horario,'01/12/2026 a 11/12/2026');assert.match(a.descricao,/Não comprova/)
})
test('dias secos separados por precipitação não são somados', () => {
  const rains=[...Array(6).fill(0),1,...Array(6).fill(0)]
  assert.deepEqual(buildForecastIndicators(days(Array(13).fill(25),rains),'Cidade'),[])
})
test('fetch bem-sucedido sem indicadores continua disponível, sem exemplos', async () => {
  const {fetchImpl,calls}=mockFetch({results:[loc]},payload())
  const r=await fetchWeatherForecast('São Paulo', {fetchImpl})
  assert.equal(r.status,'available');assert.deepEqual(r.alerts,[]);assert.ok(r.updatedAt)
  assert.equal(calls[0].url.searchParams.get('countryCode'),'BR');assert.equal(calls[0].url.searchParams.get('name'),'São Paulo')
  assert.equal(calls[1].url.searchParams.get('forecast_days'),'14');assert.equal(calls[1].url.searchParams.get('timezone'),'auto')
  assert.equal(calls[1].url.searchParams.get('temperature_unit'),'celsius');assert.equal(calls[1].url.searchParams.get('precipitation_unit'),'mm')
})
test('fetch com indicadores retorna somente dados derivados da previsão', async () => {
  const {fetchImpl}=mockFetch({results:[loc]},payload([38],[30]))
  const r=await fetchWeatherForecast('São Paulo',{fetchImpl})
  assert.deepEqual(ids(r.alerts),['forecast-heat','forecast-rain']);assert(r.alerts.every(x=>x.source==='forecast'&&x.updatedAt===r.updatedAt))
})
test('cidade ausente não realiza requisição', async () => {
  const r=await fetchWeatherForecast('Não informada',{fetchImpl:()=>{throw new Error('não deveria chamar')}})
  assert.equal(r.reason,'missing-city');assert.deepEqual(r.alerts,[])
})
test('geocodificação sem resultado ou ambígua não consulta previsão', async () => {
  for (const [results,reason] of [[[],'city-not-found'],[[loc,{...loc,latitude:-20}],'ambiguous-city']]) {
    const {fetchImpl,calls}=mockFetch({results},payload())
    const r=await fetchWeatherForecast('São Paulo',{fetchImpl});assert.equal(r.reason,reason);assert.deepEqual(r.alerts,[]);assert.equal(calls.length,1)
  }
})
test('HTTP com erro, falha de rede ou JSON inválido retornam indisponível sem simulação', async () => {
  for (const fetchImpl of [async()=>response({},false),async()=>{throw Error('network')},async()=>({ok:true,json:async()=>{throw Error('JSON')}})]) {
    const r=await fetchWeatherForecast('São Paulo',{fetchImpl});assert.equal(r.reason,'request-failed');assert.deepEqual(r.alerts,[])
  }
})
test('previsão malformada não usa valores padrão nem dados fictícios', async () => {
  const {fetchImpl}=mockFetch({results:[loc]},payload([null],[0]))
  const r=await fetchWeatherForecast('São Paulo',{fetchImpl});assert.equal(r.reason,'invalid-forecast');assert.deepEqual(r.alerts,[])
})
test('cancelamento antes ou durante a consulta não retorna resultado antigo', async () => {
  const controller=new AbortController();controller.abort()
  let called=false;const r=await fetchWeatherForecast('São Paulo',{signal:controller.signal,fetchImpl:()=>{called=true}})
  assert.equal(called,false);assert.equal(r.status,'unavailable')
  const active=new AbortController();const result=await fetchWeatherForecast('São Paulo',{signal:active.signal,fetchImpl:async()=>{active.abort();return response({results:[loc]})}})
  assert.deepEqual(result.alerts,[]);assert.equal(result.status,'unavailable')
})
test('cenários separados: todos fictícios, exemplos e seleção individual', () => {
  assert.equal(getSimulatedAlerts('examples').length,6);assert(ALERTS.every(x=>x.source==='simulation'))
  for (const [scenario,id] of [['calor','a2'],['chuva','a1'],['seca','a4']]) assert.deepEqual(ids(getSimulatedAlerts(scenario)),[id])
  assert.deepEqual(getSimulatedAlerts('forecast'),[])
})
test('texto copiado preserva origem, período e aviso; origem desconhecida é rejeitada', async () => {
  assert.match(buildAlertShareText(ALERTS[0]),/^SIMULAÇÃO — exemplo fictício/)
  const {fetchImpl}=mockFetch({results:[loc]},payload([38],[30]))
  const r=await fetchWeatherForecast('São Paulo',{fetchImpl});const text=buildAlertShareText(r.alerts[0])
  assert.match(text,/^PREVISÃO INDICATIVA/);assert.match(text,/não é alerta oficial/);assert.match(text,/Consulta \(UTC\)/);assert.match(text,/01\/12\/2026/)
  assert.throws(()=>buildAlertShareText({source:'unknown'}))
})
