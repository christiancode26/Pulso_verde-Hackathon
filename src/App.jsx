import React, { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'

// Páginas (Seção 8 do CONTEXT.md)
const Login = lazy(() => import('./pages/Login'))
const Home = lazy(() => import('./pages/Home'))
const Missao = lazy(() => import('./pages/Missao'))
const Feed = lazy(() => import('./pages/Feed'))
const Calendario = lazy(() => import('./pages/Calendario'))
const Ranking = lazy(() => import('./pages/Ranking'))
const Perfil = lazy(() => import('./pages/Perfil'))
const Resgate = lazy(() => import('./pages/Resgate'))
const Doe = lazy(() => import('./pages/Doe'))
const Alertas = lazy(() => import('./pages/Alertas'))

// Guard de acesso: sessão real ou entrada explícita em demonstração
function ProtectedRoute({ children }) {
  const { hasAccess, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#2E9E5B] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold text-gray-500">Carregando Pulso Verde...</span>
        </div>
      </div>
    )
  }

  if (!hasAccess) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return children
}

// Redireciona o usuário para /home caso já esteja logado
function PublicOnlyRoute({ children }) {
  const { hasAccess, loading } = useAuth()

  if (loading) return null

  if (hasAccess) {
    return <Navigate to="/home" replace />
  }

  return children
}

export default function App() {
  return (
    <Suspense fallback={<div role="status" className="min-h-screen flex items-center justify-center text-sm text-gray-600">Carregando Pulso Verde…</div>}>
    <Routes>
      {/* 01 - Tela de Login e Cadastro */}
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />

      {/* Telas principais protegidas encapsuladas no Layout padrão com BottomNav */}
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<Home />} />
        <Route path="/missao" element={<Missao />} />
        <Route path="/missao/:id" element={<Missao />} />
        <Route path="/feed" element={<Feed />} />
        <Route path="/calendario" element={<Calendario />} />
        <Route path="/ranking" element={<Ranking />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/resgate" element={<Resgate />} />
        <Route path="/doe" element={<Doe />} />
        <Route path="/alertas" element={<Alertas />} />
      </Route>

      {/* Rota coringa */}
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
    </Suspense>
  )
}
