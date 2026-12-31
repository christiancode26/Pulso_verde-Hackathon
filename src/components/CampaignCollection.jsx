import React from 'react'
import { Link } from 'react-router-dom'
import { Check, Lock, Clock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { monthProgress, milestoneProgress } from '../data/campaignProgress'
import { MONTH_COLORS, getMonthTheme } from '../theme/monthColors'
import BraceletIcon from './BraceletIcon'

const labels = { concluido: 'Conquistado', andamento: 'Em andamento', encerrado: 'Encerrado', futuro: 'Bloqueado' }

export function CampaignBadges() {
  const { cycle, userMissions, badges, progressReady } = useAuth()
  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black text-gray-900">Emblemas das campanhas · {cycle.year}</h2>
        {progressReady && <span className="text-xs font-bold text-gray-500">{badges.length} de 12 conquistados</span>}
      </div>
      {!progressReady ? <p className="text-sm text-gray-500">Progresso indisponível. Recarregue para consultar suas conquistas.</p> :
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {Object.values(MONTH_COLORS).map(theme => {
            const { status, completed, total } = monthProgress(theme.month, cycle, userMissions, badges)
            const isActive = theme.month === cycle.month
            const content = (
              <>
                <div className="w-12 h-12 rounded-full flex flex-col items-center justify-center font-bold text-xs"
                  style={{ backgroundColor: status === 'concluido' || isActive ? theme.hex : '#E5E7EB',
                    color: status === 'concluido' || isActive ? theme.textColor : '#4B5563' }}>
                  {status === 'concluido' ? <Check className="w-4 h-4 stroke-[3]" /> :
                    status === 'futuro' ? <Lock className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  <span className="text-[9px] font-black">{theme.short}</span>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-gray-800">{theme.name}</h3>
                  <span className="text-[10px] font-semibold text-gray-600 block">{labels[status]}</span>
                  <span className="text-[11px] text-gray-500">{completed}/{total} missões</span>
                </div>
                {isActive && <span className="text-[10px] font-bold text-emerald-800">Ver missões</span>}
              </>
            )
            const classes = 'rounded-2xl p-3 border flex flex-col items-center text-center gap-2 ' +
              (isActive ? 'border-2 bg-white shadow-sm hover:shadow-md' : status === 'concluido' ? 'border-gray-100 bg-white' : 'border-gray-200 bg-gray-50')
            return isActive ? <Link key={theme.month} to="/home" data-month={theme.month} data-status={status} className={classes} style={{ borderColor: theme.hex }}>{content}</Link>
              : <div key={theme.month} data-month={theme.month} data-status={status} className={classes}>{content}</div>
          })}
        </div>}
      <p className="text-xs text-gray-500">Apenas as missões do mês vigente podem ser concluídas. Campanhas encerradas não podem ser recuperadas.</p>
    </section>
  )
}

export function CampaignRewards() {
  const { cycle, badges, progressReady } = useAuth()
  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm space-y-5">
      <div>
        <h2 className="text-lg font-black text-gray-900">Marcos de pulseira · {cycle.year}</h2>
        <p className="text-xs text-gray-500 mt-1">Após 3, 6 e 12 campanhas completas. Resgate ilustrativo, sem fabricação ou envio.</p>
      </div>
      {!progressReady ? <p className="text-sm text-gray-500">Progresso indisponível.</p> :
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {milestoneProgress(badges, cycle).map(item => {
            const theme = item.earned ? getMonthTheme(item.month) : null
            return (
              <div key={item.target} data-milestone={item.target} data-earned={item.earned}
                className="flex flex-col items-center rounded-2xl border border-gray-100 p-4 text-center gap-2">
                <BraceletIcon color={theme?.hex ?? '#9CA3AF'} size="md" isLocked={!item.earned} monogram="PV" />
                <h3 className="text-sm font-bold text-gray-900">{item.target} meses</h3>
                <p className="text-xs font-semibold text-gray-600">{item.earned ? 'Desbloqueada em ' + theme.name : item.achievable ? 'Faltam ' + item.remaining + ' campanhas' : 'Não alcançável nesta edição · faltam ' + item.remaining}</p>
                {item.earned && <Link to={'/resgate?marco=' + item.target + '&ano=' + cycle.year}
                  className="px-3 py-1.5 rounded-xl border border-emerald-200 text-xs font-bold text-emerald-800 hover:bg-emerald-50">
                  Simular resgate
                </Link>}
              </div>
            )
          })}
        </div>}
    </section>
  )
}
