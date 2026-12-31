import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Zap, Flame, CheckCircle2, Award, LogOut, Heart } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { CampaignBadges, CampaignRewards } from '../components/CampaignCollection'

export default function Perfil() {
  const { profile, signOut, user, cycle, badges, progressReady } = useAuth()
  const [logoutError, setLogoutError] = useState('')
  const handleLogout = async () => {
    setLogoutError('')
    try { await signOut() } catch { setLogoutError('Não foi possível sair. Tente novamente.') }
  }
  const initials = profile.nome.trim().split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase() || 'PV'
  const stats = [
    { label: 'pontos acumulados', value: profile.pontos, Icon: Zap, color: 'text-amber-600 bg-amber-50' },
    { label: 'dias de sequência', value: profile.streak, Icon: Flame, color: 'text-orange-600 bg-orange-50' },
    { label: 'missões em ' + cycle.year, value: profile.acoesFeitas, Icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'emblemas em ' + cycle.year, value: badges.length, Icon: Award, color: 'text-blue-600 bg-blue-50' },
  ]
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-xl shrink-0">{initials}</div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900">{profile.nome}</h1>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <span>{profile.bairro}, {profile.cidade}</span>
            </div>
          </div>
        </div>
        {user && <button onClick={handleLogout} title="Sair da conta" className="p-2.5 text-gray-500 hover:text-red-600 rounded-2xl border border-gray-200"><LogOut className="w-5 h-5" /></button>}
      </div>
      {logoutError && <p role="alert" className="text-sm text-red-700">{logoutError}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map(({ label, value, Icon, color }) => (
          <div key={label} className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm flex items-center gap-3">
            <div className={'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ' + color}><Icon className="w-5 h-5" /></div>
            <div>
              <span className="text-xl font-black text-gray-900 block">{progressReady ? value : '—'}</span>
              <span className="text-xs text-gray-500 font-semibold">{label}</span>
            </div>
          </div>
        ))}
      </div>
      <CampaignBadges />
      <CampaignRewards />
      <Link to="/doe" className="bg-[#153B2D] rounded-3xl p-6 text-white flex items-center gap-4 shadow-sm">
        <Heart className="w-6 h-6 shrink-0 text-emerald-300" />
        <div><h2 className="font-bold">Apoie um projeto ambiental</h2><p className="text-xs text-emerald-100">Explore a simulação de doação, sem pagamento real.</p></div>
      </Link>
    </div>
  )
}
