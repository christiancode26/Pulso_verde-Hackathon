/**
 * Previsões indicativas do Open-Meteo. As regras abaixo são heurísticas do
 * protótipo, não critérios oficiais de risco ou diagnóstico de eventos.
 * Nunca completar a resposta da API com conteúdo simulado.
 */
const FORECAST_DAYS = 14
const TIMEOUT_MS = 5000

function normalize(value) {
  return value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function unavailable(city, reason) {
  return { status: 'unavailable', city, reason, alerts: [] }
}

// A consulta usa apenas a cidade informada, nunca o endereço ou o bairro.
// Não escolher silenciosamente uma localidade homônima ou de outro país.
export function resolveLocation(results, query) {
  const cityName = normalize(query.split(',')[0])
  const candidates = (Array.isArray(results) ? results : []).filter((item) =>
    item?.country_code === 'BR' && typeof item.name === 'string' &&
    normalize(item.name) === cityName && typeof item.feature_code === 'string' &&
    item.feature_code.startsWith('PPL') &&
    Number.isFinite(item.latitude) && Math.abs(item.latitude) <= 90 &&
    Number.isFinite(item.longitude) && Math.abs(item.longitude) <= 180)
  if (candidates.length === 0) return { reason: 'city-not-found' }
  if (candidates.length > 1) return { reason: 'ambiguous-city' }
  const { name, admin1, latitude, longitude } = candidates[0]
  return { city: [name, admin1, 'Brasil'].filter(Boolean).join(', '), latitude, longitude }
}

function dateMillis(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN
  const value = Date.parse(date + 'T00:00:00Z')
  return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === date ? value : NaN
}

export function parseDailyForecast(payload) {
  const daily = payload?.daily
  const units = payload?.daily_units
  if (!daily || units?.temperature_2m_max !== '°C' || units?.precipitation_sum !== 'mm') return null
  const { time, temperature_2m_max: temperatures, precipitation_sum: precipitation } = daily
  if (!Array.isArray(time) || !Array.isArray(temperatures) || !Array.isArray(precipitation) ||
      time.length === 0 || time.length !== temperatures.length || time.length !== precipitation.length) return null
  const dates = time.map(dateMillis)
  if (dates.some((value, i) => !Number.isFinite(value) || (i > 0 && value - dates[i - 1] !== 86400000)) ||
      temperatures.some((value) => !Number.isFinite(value)) ||
      precipitation.some((value) => !Number.isFinite(value) || value < 0)) return null
  return time.map((date, i) => ({ date, temperature: temperatures[i], rain: precipitation[i] }))
}

function longestRun(days, matches) {
  let best = [], current = []
  for (const day of days) {
    current = matches(day) ? [...current, day] : []
    if (current.length > best.length) best = current
  }
  return best
}

function formatDate(date) {
  const [year, month, day] = date.split('-')
  return `${day}/${month}/${year}`
}

function period(days) {
  return days.length === 1 ? formatDate(days[0].date) : `${formatDate(days[0].date)} a ${formatDate(days.at(-1).date)}`
}

export function buildForecastIndicators(days, city) {
  const first = days[0]
  if (!first) return []
  const alerts = []
  const add = (alert, interval = [first]) => alerts.push({
    ...alert, source: 'forecast', city, horario: period(interval),
    acoes: ['Acompanhe as previsões e consulte os avisos oficiais locais.'],
  })
  // Temperatura máxima de um dia não caracteriza uma onda de calor.
  if (first.temperature >= 35) {
    add({ id: 'forecast-heat', titulo: `Máxima prevista de ${first.temperature}°C`,
      nivel: first.temperature >= 38 ? 'vermelho' : 'amarelo', tipo: 'Saúde',
      descricao: `A máxima diária prevista para ${city} atingiu o limiar experimental de calor. Isso não determina uma onda de calor nem um alerta oficial.` })
  }
  if (first.rain >= 30) {
    add({ id: 'forecast-rain', titulo: `Precipitação diária prevista de ${first.rain} mm`,
      nivel: 'laranja', tipo: 'Enchente',
      descricao: `O total previsto para a data em ${city} atingiu o limiar experimental de precipitação. O valor não confirma enchentes ou alagamentos.` })
  }
  // Dias consecutivos, e não a contagem de dias dispersos.
  const wetRun = longestRun(days.slice(0, 5), (day) => day.rain > 5)
  if (wetRun.length >= 3) {
    add({ id: 'forecast-wet-sequence', titulo: `${wetRun.length} dias consecutivos com precipitação acima de 5 mm previstos`,
      nivel: 'laranja', tipo: 'Deslizamento',
      descricao: `Sequência indicativa de precipitação na previsão para ${city}. Não mede o solo nem determina risco de deslizamento.` }, wetRun)
  }
  // O requisito original usa mais de dez dias. Não confundir previsão com
  // histórico observado, déficit hídrico ou diagnóstico de seca.
  const dryRun = longestRun(days, (day) => day.rain === 0)
  if (dryRun.length > 10) {
    add({ id: 'forecast-dry-sequence', titulo: `${dryRun.length} dias consecutivos previstos sem precipitação`,
      nivel: 'amarelo', tipo: 'Seca',
      descricao: `A previsão para ${city} indica uma sequência sem precipitação. Não comprova estiagem ocorrida, seca ou situação de reservatórios.` }, dryRun)
  }
  return alerts
}

async function requestJson(url, fetchImpl, signal) {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
  requestSignal.throwIfAborted()
  const response = await fetchImpl(url, { signal: requestSignal })
  if (!response.ok) throw new Error('HTTP error')
  const payload = await response.json()
  requestSignal.throwIfAborted()
  return payload
}

export async function fetchWeatherForecast(cityInput, { fetchImpl = globalThis.fetch, signal } = {}) {
  const query = typeof cityInput === 'string' ? cityInput.trim() : ''
  if (!query || normalize(query) === 'nao informada') return unavailable(query, 'missing-city')
  try {
    const geoParams = new URLSearchParams({ name: query, count: '20', language: 'pt', format: 'json', countryCode: 'BR' })
    const geo = await requestJson(`https://geocoding-api.open-meteo.com/v1/search?${geoParams}`, fetchImpl, signal)
    const location = resolveLocation(geo?.results, query)
    if (location.reason) return unavailable(query, location.reason)
    const weatherParams = new URLSearchParams({
      latitude: String(location.latitude), longitude: String(location.longitude),
      daily: 'temperature_2m_max,precipitation_sum', timezone: 'auto',
      temperature_unit: 'celsius', precipitation_unit: 'mm', forecast_days: String(FORECAST_DAYS),
    })
    const payload = await requestJson(`https://api.open-meteo.com/v1/forecast?${weatherParams}`, fetchImpl, signal)
    const days = parseDailyForecast(payload)
    if (!days) return unavailable(location.city, 'invalid-forecast')
    const updatedAt = new Date().toISOString()
    return { status: 'available', city: location.city,
      alerts: buildForecastIndicators(days, location.city).map(item => ({ ...item, updatedAt })),
      period: period(days), updatedAt }
  } catch {
    return unavailable(query, 'request-failed')
  }
}

// Mesmo fora da interface, um texto copiado deve deixar explícita sua origem.
export function buildAlertShareText(item) {
  if (item.source === 'simulation') {
    return `SIMULAÇÃO — exemplo fictício do Pulso Verde (não é uma previsão nem um alerta real).\n${item.titulo}\n${item.descricao}`
  }
  if (item.source === 'forecast') {
    return `PREVISÃO INDICATIVA — Open-Meteo / Pulso Verde (regra experimental, não é alerta oficial).\n${item.city} · período previsto: ${item.horario}\nConsulta (UTC): ${item.updatedAt || 'não informada'}\n${item.titulo}\n${item.descricao}\nConsulte os avisos oficiais locais.`
  }
  throw new Error('Origem do conteúdo desconhecida.')
}
