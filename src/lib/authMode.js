// A demonstração não é uma autenticação e não utiliza o backend.
const EXAMPLE_URLS = ['', 'https://seu-projeto.supabase.co', 'https://exemplo.supabase.co']
const EXAMPLE_KEYS = ['', 'sua-chave-anon-publica-aqui', 'exemplo-anon-key']

export function resolveAuthMode(url = '', key = '') {
  const normalizedUrl = url.trim().replace(/\/$/, '')
  const normalizedKey = key.trim()
  const hasUrl = !EXAMPLE_URLS.includes(normalizedUrl)
  const hasKey = !EXAMPLE_KEYS.includes(normalizedKey)
  if (!hasUrl && !hasKey) return 'demo'
  if (!hasUrl || !hasKey) return 'configuration-error'
  try {
    const parsed = new URL(normalizedUrl)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
    if (parsed.username || parsed.password || (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:'))) {
      return 'configuration-error'
    }
  } catch {
    return 'configuration-error'
  }
  return 'supabase'
}

export const DEMO_USER = Object.freeze({ id: 'pulso-verde-demo' })
export const DEMO_SESSION_KEY = 'pulso_verde_demo_session_v2'
export const DEMO_PROFILE_KEY = 'pulso_verde_demo_profile_v2'
export const DEMO_MISSIONS_KEY = 'pulso_verde_demo_missions_v2'

// Remover apenas as chaves legadas deste aplicativo, incluindo cadastros
// que armazenavam senhas em texto simples. Não afetar a sessão do SDK.
export function clearLegacyStorage(storage) {
  for (const key of [
    'pulso_verde_registered_users',
    'pulso_verde_auth_user',
    'pulso_verde_user_profile',
    'pulso_verde_user_missions',
  ]) {
    try { storage?.removeItem(key) } catch { /* armazenamento indisponível */ }
  }
}

export function readStorage(storage, key, fallback) {
  try {
    const value = storage?.getItem(key)
    return value === null || value === undefined ? fallback : JSON.parse(value)
  } catch {
    return fallback
  }
}

export function writeStorage(storage, key, value) {
  try {
    if (value === null) storage?.removeItem(key)
    else storage?.setItem(key, JSON.stringify(value))
  } catch { /* a sessão demonstrativa ainda pode funcionar em memória */ }
}

export function getDemoUser(storage, mode) {
  return mode === 'demo' && readStorage(storage, DEMO_SESSION_KEY, false) === true
    ? DEMO_USER
    : null
}

export function getSessionUser(session) {
  return session?.access_token && session?.user?.id ? session.user : null
}
