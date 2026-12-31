import React, { useState, useEffect } from 'react'
import {
  PhoneCall,
  CheckSquare,
  Square,
  Share2,
  ShieldAlert,
  Sparkles,
  RefreshCw,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchWeatherForecast, buildAlertShareText } from '../services/weatherService'
import { getSimulatedAlerts } from '../data/alerts'
import Badge from '../components/Badge'
import Button from '../components/Button'

export default function Alertas() {
  const { profile, addPoints, isDemoMode } = useAuth()
  const initialCity = profile?.cidade === 'Não informada' ? '' : profile?.cidade || ''
  const [city, setCity] = useState(initialCity)
  const [cityDraft, setCityDraft] = useState(initialCity)
  const [mode, setMode] = useState('forecast')
  const [refresh, setRefresh] = useState(0)
  const [forecast, setForecast] = useState(null)
  const [selectedFilter, setSelectedFilter] = useState('Todos')
  const [toastMessage, setToastMessage] = useState(null)
  const [completedSimulations, setCompletedSimulations] = useState([])

  const isSimulation = mode !== 'forecast'
  const currentForecast = forecast?.query === city && forecast?.refresh === refresh ? forecast.result : null
  const loadingWeather = !isSimulation && !currentForecast
  const alerts = isSimulation ? getSimulatedAlerts(mode) : currentForecast?.alerts || []
  const unavailableMessages = {
    'missing-city': 'Informe uma cidade brasileira para consultar previsões.',
    'city-not-found': 'Não encontramos uma localidade brasileira correspondente à cidade informada.',
    'ambiguous-city': 'Há mais de uma localidade com esse nome. A previsão não foi selecionada automaticamente. Informe cidade e estado no campo de consulta.',
    'invalid-forecast': 'A previsão retornou dados incompletos ou inválidos.',
    'request-failed': 'Não foi possível consultar o Open-Meteo. Tente novamente.',
  }

  // Checklist interativo do Plano de Emergência (Seção 5)
  const [checklist, setChecklist] = useState({
    mochila: false,
    contatos: true,
    rota: false,
    pontoEncontro: false,
    abrigo: false,
  })

  // Cancelar consultas antigas ao trocar modo, cidade ou iniciar atualização.
  useEffect(() => {
    if (mode !== 'forecast') return
    const controller = new AbortController()
    fetchWeatherForecast(city, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setForecast({ query: city, refresh, result })
    })
    return () => controller.abort()
  }, [city, mode, refresh])

  const handleScenarioChange = (scenario) => {
    setSelectedFilter('Todos')
    setMode(scenario)
    if (scenario === 'forecast') setRefresh(value => value + 1)
  }

  const toggleChecklistItem = (key) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleDoMission = (item) => {
    if (!isDemoMode || item.source !== 'simulation' || completedSimulations.includes(item.id)) return
    setCompletedSimulations(prev => [...prev, item.id])
    addPoints(10)
    setToastMessage('Missão demonstrativa concluída! +10 pontos fictícios.')
    setTimeout(() => setToastMessage(null), 4000)
  }

  const handleNotifyNeighbors = async (item) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(buildAlertShareText(item))
      setToastMessage(item.source === 'simulation'
        ? 'Exemplo copiado com identificação de simulação.'
        : 'Previsão indicativa copiada com identificação da fonte.')
    } catch {
      setToastMessage('Não foi possível copiar o conteúdo. Nada foi enviado.')
    }
    setTimeout(() => setToastMessage(null), 4000)
  }

  const filters = ['Todos', 'Enchente', 'Saúde', 'Deslizamento', 'Seca', 'Adaptação urbana']

  const filteredAlerts = alerts.filter((item) => {
    if (selectedFilter === 'Todos') return true
    if (selectedFilter === 'Saúde') return item.tipo === 'Saúde' || item.tipo === 'Calor'
    return item.tipo?.toLowerCase() === selectedFilter.toLowerCase()
  })

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-8">
      {/* Toast flutuante de pontos e avisos */}
      {toastMessage && (
        <div role="status" className="fixed top-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 bg-[#153B2D] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-emerald-500/30 animate-bounce">
          <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
          <span className="text-sm font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Origem da informação sempre visível, inclusive sem resultado. */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">Previsões e cenários</h1>
          <p className="text-xs text-gray-600 mt-1">Protótipo educacional: não emite alertas oficiais. Consulte os órgãos oficiais para decisões de emergência.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-label="Origem dos dados">
          {[
            ['forecast', 'Previsão Open-Meteo'], ['examples', 'Exemplos simulados'],
            ['calor', 'Simulação de calor'], ['chuva', 'Simulação de temporal'], ['seca', 'Simulação de seca'],
          ].map(([value, label]) => (
            <button key={value} type="button" aria-pressed={mode === value}
              onClick={() => handleScenarioChange(value)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${mode === value
                ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}>
              {label}
            </button>
          ))}
          {!isSimulation && (
            <button type="button" onClick={() => setRefresh(value => value + 1)} title="Atualizar previsão"
              aria-label="Atualizar previsão" disabled={loadingWeather}
              className="p-2 bg-white border border-gray-200 rounded-xl text-gray-600 disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${loadingWeather ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
        {!isSimulation && (
          <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
            event.preventDefault()
            setCity(cityDraft.trim())
            setSelectedFilter('Todos')
            setRefresh(value => value + 1)
          }}>
            <label className="flex-1 min-w-[12rem] text-xs font-bold text-gray-700">
              Cidade da previsão (Brasil)
              <input value={cityDraft} onChange={event => setCityDraft(event.target.value)}
                placeholder="Ex.: Franca, São Paulo" maxLength={120} required
                className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal" />
            </label>
            <Button type="submit" variant="secondary" size="sm">Consultar cidade</Button>
          </form>
        )}
        {isSimulation ? (
          <div role="status" className="p-4 bg-purple-50 border border-purple-200 rounded-2xl text-xs text-purple-950 space-y-1">
            <p className="font-bold">SIMULAÇÃO — cenário fictício</p>
            <p>Os valores, horários e situações abaixo são ilustrativos; não representam o clima atual de nenhuma cidade.</p>
          </div>
        ) : (
          <div role="status" className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-xs text-blue-950 space-y-1">
            <p className="font-bold">Previsão indicativa · Open-Meteo</p>
            {loadingWeather ? <p>Consultando a previsão para {city || 'a cidade informada'}…</p> : currentForecast.status === 'unavailable' ? (
              <><p className="font-semibold">Previsão indisponível.</p><p>{unavailableMessages[currentForecast.reason]}</p>
                <p>Nenhuma simulação é exibida como substituição da previsão.</p></>
            ) : (
              <><p>Localidade consultada: {currentForecast.city}</p><p>Período previsto: {currentForecast.period}</p>
                <p>Consulta: {new Date(currentForecast.updatedAt).toLocaleString('pt-BR')}</p>
                <p>Os indicadores seguem limiares experimentais, não classificações oficiais. Máxima e total diário consideram o primeiro dia; sequências usam os períodos indicados. A consulta é municipal, não do bairro.</p></>
            )}
          </div>
        )}
      </div>

      {/* Botões de Emergência (Atalhos 199, 193, 192) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <a
          href="tel:199"
          className="flex items-center justify-between p-4 bg-orange-50 border border-orange-200 rounded-2xl hover:bg-orange-100 transition-colors shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center font-black text-sm shadow">
              199
            </div>
            <div>
              <span className="text-xs font-black text-orange-950 block">Defesa Civil</span>
              <span className="text-[11px] text-orange-700">Enchentes e encostas</span>
            </div>
          </div>
          <PhoneCall className="w-4 h-4 text-orange-600" />
        </a>

        <a
          href="tel:193"
          className="flex items-center justify-between p-4 bg-red-50 border border-red-200 rounded-2xl hover:bg-red-100 transition-colors shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center font-black text-sm shadow">
              193
            </div>
            <div>
              <span className="text-xs font-black text-red-950 block">Bombeiros</span>
              <span className="text-[11px] text-red-700">Resgates e desabamentos</span>
            </div>
          </div>
          <PhoneCall className="w-4 h-4 text-red-600" />
        </a>

        <a
          href="tel:192"
          className="flex items-center justify-between p-4 bg-blue-50 border border-blue-200 rounded-2xl hover:bg-blue-100 transition-colors shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-sm shadow">
              192
            </div>
            <div>
              <span className="text-xs font-black text-blue-950 block">SAMU</span>
              <span className="text-[11px] text-blue-700">Socorro médico e insolação</span>
            </div>
          </div>
          <PhoneCall className="w-4 h-4 text-blue-600" />
        </a>
      </div>

      {/* Grid com Plano de Emergência (Checklist) + Lista de Alertas */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        {/* Lista de Alertas (8 colunas) */}
        <div className="xl:col-span-8 space-y-6">
          {/* Barra de Filtros */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {filters.map((filter) => (
              <button
                key={filter}
                onClick={() => setSelectedFilter(filter)}
                aria-pressed={selectedFilter === filter}
                className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all ${
                  selectedFilter === filter
                    ? 'bg-gray-900 text-white shadow-sm'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

          {/* Cards dos indicadores ou simulações, nunca misturados. */}
          {!loadingWeather && (isSimulation || currentForecast?.status === 'available') && filteredAlerts.length === 0 && (
            <div className="p-5 bg-white border border-gray-200 rounded-2xl text-sm text-gray-600">
              {alerts.length === 0 && !isSimulation
                ? 'Nenhum indicador foi gerado pelas regras experimentais. Isso não garante ausência de risco.'
                : 'Nenhum resultado para o filtro selecionado.'}
            </div>
          )}
          <div className="space-y-4">
            {filteredAlerts.map((item) => {
              const riskColors = {
                verde: { border: 'border-emerald-200', bg: 'bg-emerald-50/50', badge: 'verde' },
                amarelo: { border: 'border-amber-200', bg: 'bg-amber-50/50', badge: 'amarelo' },
                laranja: { border: 'border-orange-200', bg: 'bg-orange-50/50', badge: 'laranja' },
                vermelho: { border: 'border-red-200', bg: 'bg-red-50/50', badge: 'vermelho' },
              }
              const currentStyle = riskColors[item.nivel] || riskColors.laranja

              return (
                <div
                  key={item.id}
                  data-source={item.source}
                  className={`bg-white rounded-3xl p-5 sm:p-6 border-2 ${currentStyle.border} shadow-sm space-y-4`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-bold text-gray-600">{item.source === 'simulation' ? 'SIMULAÇÃO' : 'PREVISÃO OPEN-METEO'}</span>
                      <Badge variant="risk" level={item.nivel}>
                        {item.source === 'simulation' ? 'EXEMPLO' : 'REGRA EXPERIMENTAL'} {item.nivel?.toUpperCase()}
                      </Badge>
                      <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                        • {item.tipo}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-gray-400">
                      {item.horario}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-black text-gray-900">
                      {item.titulo}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                      {item.descricao}
                    </p>
                  </div>

                  {/* O que fazer agora (Seção 5) */}
                  {item.acoes && item.acoes.length > 0 && (
                    <div className={`p-4 rounded-2xl ${currentStyle.bg} border border-gray-100 space-y-2`}>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 block">
                        {item.source === 'simulation' ? 'Atividades ilustrativas:' : 'Consulta e preparação:'}
                      </span>
                      <ul className="space-y-1.5 text-xs text-gray-700 font-medium">
                        {item.acoes.map((action, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-orange-500 font-black">•</span>
                            <span>{action}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100">
                    {isDemoMode && item.source === 'simulation' && (
                      <Button size="sm" variant="brand" onClick={() => handleDoMission(item)}
                        disabled={completedSimulations.includes(item.id)} icon={<Sparkles className="w-3.5 h-3.5" />}>
                        {completedSimulations.includes(item.id) ? 'Missão simulada concluída' : 'Simular missão (+10 pts)'}
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => handleNotifyNeighbors(item)} icon={<Share2 className="w-3.5 h-3.5" />}>
                      {item.source === 'simulation' ? 'Copiar exemplo fictício' : 'Copiar previsão indicativa'}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Coluna Direita (4 colunas): Plano de Emergência Fixo */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4 sticky top-6">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
                  Checklist fixo
                </span>
                <h3 className="text-base font-black text-gray-900">
                  Plano de emergência
                </h3>
              </div>
            </div>

            <p className="text-xs text-gray-500 leading-relaxed">
              Marque os itens preparados na sua casa para garantir resposta rápida em eventos extremos.
            </p>

            {/* Checklist Interativo */}
            <div className="space-y-3 pt-2">
              <div
                onClick={() => toggleChecklistItem('mochila')}
                className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100/70 transition-colors cursor-pointer select-none"
              >
                <div className="mt-0.5 text-brand-green">
                  {checklist.mochila ? (
                    <CheckSquare className="w-4 h-4 fill-brand-green text-white" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-400" />
                  )}
                </div>
                <div>
                  <h5 className="text-xs font-bold text-gray-900 leading-tight">Mochila de emergência</h5>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Documentos, água, lanterna e medicamentos essenciais.
                  </p>
                </div>
              </div>

              <div
                onClick={() => toggleChecklistItem('contatos')}
                className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100/70 transition-colors cursor-pointer select-none"
              >
                <div className="mt-0.5 text-brand-green">
                  {checklist.contatos ? (
                    <CheckSquare className="w-4 h-4 fill-brand-green text-white" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-400" />
                  )}
                </div>
                <div>
                  <h5 className="text-xs font-bold text-gray-900 leading-tight">Contatos de emergência</h5>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Telefones dos bombeiros, vizinhos e familiares impressos.
                  </p>
                </div>
              </div>

              <div
                onClick={() => toggleChecklistItem('rota')}
                className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100/70 transition-colors cursor-pointer select-none"
              >
                <div className="mt-0.5 text-brand-green">
                  {checklist.rota ? (
                    <CheckSquare className="w-4 h-4 fill-brand-green text-white" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-400" />
                  )}
                </div>
                <div>
                  <h5 className="text-xs font-bold text-gray-900 leading-tight">Rota de saída segura</h5>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Caminho mapeado longe de pontos de alagamento do bairro.
                  </p>
                </div>
              </div>

              <div
                onClick={() => toggleChecklistItem('pontoEncontro')}
                className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100/70 transition-colors cursor-pointer select-none"
              >
                <div className="mt-0.5 text-brand-green">
                  {checklist.pontoEncontro ? (
                    <CheckSquare className="w-4 h-4 fill-brand-green text-white" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-400" />
                  )}
                </div>
                <div>
                  <h5 className="text-xs font-bold text-gray-900 leading-tight">Ponto de encontro</h5>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Local alto e seguro combinado com a família.
                  </p>
                </div>
              </div>

              <div
                onClick={() => toggleChecklistItem('abrigo')}
                className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100/70 transition-colors cursor-pointer select-none"
              >
                <div className="mt-0.5 text-brand-green">
                  {checklist.abrigo ? (
                    <CheckSquare className="w-4 h-4 fill-brand-green text-white" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-400" />
                  )}
                </div>
                <div>
                  <h5 className="text-xs font-bold text-gray-900 leading-tight">Abrigo mais próximo</h5>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Escola ou centro comunitário de apoio cadastrado.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
