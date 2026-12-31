import React from 'react'
import { NavLink } from 'react-router-dom'
import { Home, Calendar, AlertTriangle, Trophy, User, MessageSquareHeart } from 'lucide-react'

const navItems = [
  { to: '/home', label: 'Início', icon: Home },
  { to: '/feed', label: 'Feed', icon: MessageSquareHeart },
  { to: '/calendario', label: 'Calendário', icon: Calendar },
  { to: '/alertas', label: 'Alertas', icon: AlertTriangle },
  { to: '/ranking', label: 'Ranking', icon: Trophy },
  { to: '/perfil', label: 'Perfil', icon: User },
]

export default function BottomNav() {
  return (
    <nav aria-label="Navegação principal" className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-gray-100 shadow-sm lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="max-w-lg mx-auto grid grid-cols-6 min-h-16 px-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) =>
            'min-w-0 flex flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10px] rounded-xl ' +
            (isActive ? 'font-bold text-emerald-800 bg-emerald-50' : 'font-semibold text-gray-600')}>
            <Icon aria-hidden="true" className="w-5 h-5 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
