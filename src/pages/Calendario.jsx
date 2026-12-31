import React from 'react'
import { useAuth } from '../context/AuthContext'
import { CampaignBadges, CampaignRewards } from '../components/CampaignCollection'

export default function Calendario() {
  const { cycle } = useAuth()
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      <div className="bg-gradient-to-r from-[#153B2D] to-[#205C46] rounded-3xl p-6 sm:p-10 text-white shadow-md space-y-2">
        <span className="text-xs font-bold uppercase tracking-widest text-emerald-200">Coleção {cycle.year} · Horário de São Paulo</span>
        <h1 className="text-2xl sm:text-3xl font-black">Um ano de impacto positivo</h1>
        <p className="text-sm text-emerald-100 max-w-xl">Complete as duas missões do mês para conquistar o emblema e 5 pontos de bônus. A coleção renova a cada ano.</p>
      </div>
      <CampaignBadges />
      <CampaignRewards />
    </div>
  )
}
