/** Conteúdo fictício para a apresentação do protótipo. Não são ocorrências reais. */
export const ALERTS = [
  {
    id: 'a1', titulo: 'Chuva forte à noite', nivel: 'laranja', tipo: 'Enchente',
    horario: 'Horário fictício: 19h a 23h',
    descricao: 'Exemplo de cenário de precipitação intensa e possíveis alagamentos.',
    acoes: ['Identificar canais oficiais de informação', 'Conversar sobre um plano familiar de preparação'],
    missaoTexto: 'Organizar um plano familiar',
  },
  {
    id: 'a2', titulo: 'Onda de calor extremo (39°C)', nivel: 'vermelho', tipo: 'Saúde',
    horario: 'Temperatura e horário fictícios',
    descricao: 'Exemplo de uma campanha comunitária de conscientização sobre calor extremo.',
    acoes: ['Conhecer orientações oficiais de saúde para períodos de calor', 'Planejar ações de conscientização comunitária'],
    missaoTexto: 'Identificar fontes oficiais de orientação',
  },
  {
    id: 'a3', titulo: 'Chuva acumulada em encosta', nivel: 'laranja', tipo: 'Deslizamento',
    horario: 'Período fictício',
    descricao: 'Exemplo de comunicação comunitária sobre condições de chuva em áreas de encosta.',
    acoes: ['Conhecer os canais de comunicação da Defesa Civil', 'Discutir a preparação familiar em ambiente seguro'],
    missaoTexto: 'Identificar canais oficiais',
  },
  {
    id: 'a4', titulo: 'Semanas consecutivas sem chuva', nivel: 'amarelo', tipo: 'Seca',
    horario: 'Período fictício',
    descricao: 'Exemplo de campanha de conscientização sobre uso responsável de água.',
    acoes: ['Identificar oportunidades de economia de água', 'Conversar sobre consumo consciente'],
    missaoTexto: 'Planejar uso consciente de água',
  },
  {
    id: 'a5', titulo: 'Cuidados depois da enchente', nivel: 'amarelo', tipo: 'Saúde',
    horario: 'Cenário fictício pós-temporal',
    descricao: 'Exemplo de campanha educativa sobre recuperação após eventos climáticos.',
    acoes: ['Consultar instruções oficiais de saúde e saneamento'],
    missaoTexto: 'Identificar orientações oficiais de saúde',
  },
  {
    id: 'a6', titulo: 'Ilha de calor no bairro', nivel: 'amarelo', tipo: 'Adaptação urbana',
    horario: 'Exemplo contínuo',
    descricao: 'Exemplo de campanha educativa sobre áreas verdes e conforto térmico.',
    acoes: ['Conhecer iniciativas locais de arborização'],
    missaoTexto: 'Pesquisar iniciativas de arborização',
  },
].map(item => ({ ...item, source: 'simulation' }))

const SCENARIOS = {
  calor: { id: 'a2' },
  chuva: { id: 'a1', titulo: 'Temporal: 45 mm em 3 horas (exemplo fictício)' },
  seca: { id: 'a4', titulo: '28 dias sem chuva (exemplo fictício)' },
}

export function getSimulatedAlerts(scenario) {
  if (scenario === 'examples') return ALERTS
  const selected = SCENARIOS[scenario]
  return selected ? ALERTS.filter(item => item.id === selected.id).map(item => ({ ...item, ...selected })) : []
}

export default ALERTS
