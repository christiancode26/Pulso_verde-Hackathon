import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Lock, ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { milestoneProgress } from '../data/campaignProgress'
import { getMonthTheme } from '../theme/monthColors'
import Button from '../components/Button'
import BraceletIcon from '../components/BraceletIcon'

export default function Resgate() {
  const [params] = useSearchParams()
  const { claimBracelet, badges, cycle, progressReady } = useAuth()
  const marco = Number(params.get('marco'))
  const year = Number(params.get('ano'))
  const reward = milestoneProgress(badges).find(item => item.target === marco)
  const eligible = progressReady && year === cycle.year && reward?.earned
  const theme = eligible ? getMonthTheme(reward.month) : null
  const [success, setSuccess] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSimulate = async () => {
    setLoading(true)
    setError('')
    try {
      await claimBracelet(marco, year)
      setSuccess({ marco, year })
    } catch { setError('Marco indisponível. Confira o calendário.') } finally { setLoading(false) }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      <Link to="/calendario" className="inline-flex items-center gap-2 text-xs font-bold text-gray-600"><ArrowLeft className="w-4 h-4" /> Voltar para o calendário</Link>
      <div className="bg-[#153B2D] rounded-3xl p-6 sm:p-8 text-white space-y-2">
        <h1 className="text-2xl font-black">Simulação de resgate de pulseiras</h1>
        <p className="text-sm text-emerald-100">Recompensa ilustrativa. Não há fabricação, envio, pagamento ou coleta de endereço.</p>
      </div>
      {!eligible ? (
        <div className="bg-white rounded-3xl p-6 border border-gray-100 text-center space-y-3">
          <Lock className="w-10 h-10 text-gray-400 mx-auto" />
          <h2 className="text-lg font-bold text-gray-900">Marco indisponível nesta edição</h2>
          <p className="text-sm text-gray-500">Consulte os marcos desbloqueados no calendário vigente.</p>
          <Link to="/calendario" className="text-sm font-bold text-emerald-700">Ver calendário</Link>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-6 border border-gray-100 text-center space-y-4">
          <BraceletIcon color={theme.hex} size="lg" monogram="PV" />
          <h2 className="text-xl font-black text-gray-900">Pulseira de {marco} meses</h2>
          <p className="text-sm text-gray-500">Edição {year} · {theme.name} (mês do marco)</p>
          {success?.marco === marco && success.year === year ? <p role="status" className="text-sm text-emerald-800 font-bold flex justify-center items-center gap-2"><CheckCircle2 className="w-5 h-5" /> Resgate simulado! Nenhum pedido foi enviado ou armazenado.</p>
            : <Button variant="brand" size="lg" loading={loading} onClick={handleSimulate}>Simular resgate da pulseira</Button>}
          {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        </div>
      )}
    </div>
  )
}
