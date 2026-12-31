import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  resolveAuthMode, clearLegacyStorage, getDemoUser, getSessionUser,
  readStorage, writeStorage, DEMO_USER, DEMO_SESSION_KEY,
} from '../src/lib/authMode.js'

function memoryStorage(initial = {}) {
  const entries = new Map(Object.entries(initial))
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key),
  }
}

test('sem variáveis: modo demonstração', () => {
  assert.equal(resolveAuthMode(), 'demo')
})
test('valores de exemplo atuais e antigos não ativam o Supabase', () => {
  assert.equal(resolveAuthMode('https://seu-projeto.supabase.co', 'sua-chave-anon-publica-aqui'), 'demo')
  assert.equal(resolveAuthMode('https://exemplo.supabase.co', 'exemplo-anon-key'), 'demo')
})
test('configuração parcial não inicia sessão de demonstração', () => {
  assert.equal(resolveAuthMode('https://projeto.supabase.co', ''), 'configuration-error')
  assert.equal(resolveAuthMode('', 'chave-de-teste'), 'configuration-error')
  assert.equal(resolveAuthMode('https://seu-projeto.supabase.co', 'chave-de-teste'), 'configuration-error')
})
test('URL inválida ou HTTP remoto bloqueia a configuração', () => {
  assert.equal(resolveAuthMode('not-a-url', 'chave-de-teste'), 'configuration-error')
  assert.equal(resolveAuthMode('http://projeto.example', 'chave-de-teste'), 'configuration-error')
  assert.equal(resolveAuthMode('https://user:password@projeto.example', 'chave-de-teste'), 'configuration-error')
})
test('configuração HTTPS válida ou Supabase local permite o fluxo real', () => {
  assert.equal(resolveAuthMode('https://projeto.supabase.co', 'chave-de-teste'), 'supabase')
  assert.equal(resolveAuthMode('http://localhost:54321', 'chave-de-teste'), 'supabase')
})
test('demo só restaura a identidade fixa após entrada explícita', () => {
  const storage = memoryStorage()
  assert.equal(getDemoUser(storage, 'demo'), null)
  writeStorage(storage, DEMO_SESSION_KEY, true)
  assert.deepEqual(getDemoUser(storage, 'demo'), DEMO_USER)
  assert.deepEqual(Object.keys(DEMO_USER), ['id'])
})
test('marcador demo não autoriza acesso em ambiente Supabase ou inválido', () => {
  const storage = memoryStorage({ [DEMO_SESSION_KEY]: 'true' })
  assert.equal(getDemoUser(storage, 'supabase'), null)
  assert.equal(getDemoUser(storage, 'configuration-error'), null)
})
test('objetos arbitrários e valores corrompidos não criam sessão demo', () => {
  const storage = memoryStorage({ [DEMO_SESSION_KEY]: '{"id":"fake"}' })
  assert.equal(getDemoUser(storage, 'demo'), null)
  storage.setItem(DEMO_SESSION_KEY, 'invalid JSON')
  assert.equal(getDemoUser(storage, 'demo'), null)
})
test('encerrar demo remove somente seu marcador', () => {
  const storage = memoryStorage({ [DEMO_SESSION_KEY]: 'true', other: 'keep' })
  writeStorage(storage, DEMO_SESSION_KEY, null)
  assert.equal(getDemoUser(storage, 'demo'), null)
  assert.equal(storage.getItem('other'), 'keep')
})
test('sessão SDK precisa de token e identidade; usuário de cadastro isolado não basta', () => {
  const user = { id: 'test-user' }
  assert.equal(getSessionUser(null), null)
  assert.equal(getSessionUser({ user }), null)
  assert.equal(getSessionUser({ access_token: 'test-token', user: {} }), null)
  assert.deepEqual(getSessionUser({ access_token: 'test-token', user }), user)
})
test('limpeza de legado não remove sessões do SDK nem dados de outros aplicativos', () => {
  const storage = memoryStorage({
    pulso_verde_registered_users: '[{"password":"dummy"}]',
    pulso_verde_auth_user: '{}', pulso_verde_user_profile: '{}', pulso_verde_user_missions: '{}',
    'sb-test-auth-token': 'sdk-session', other: 'keep', [DEMO_SESSION_KEY]: 'true',
  })
  clearLegacyStorage(storage)
  for (const key of ['pulso_verde_registered_users','pulso_verde_auth_user','pulso_verde_user_profile','pulso_verde_user_missions']) {
    assert.equal(storage.getItem(key), null)
  }
  assert.equal(storage.getItem('sb-test-auth-token'), 'sdk-session')
  assert.equal(storage.getItem('other'), 'keep')
  assert.equal(storage.getItem(DEMO_SESSION_KEY), 'true')
})
test('falhas de storage não bloqueiam a interface', () => {
  const unavailable = { getItem() { throw Error() }, setItem() { throw Error() }, removeItem() { throw Error() } }
  assert.equal(readStorage(unavailable, 'key', 0), 0)
  assert.doesNotThrow(() => writeStorage(unavailable, 'key', true))
  assert.doesNotThrow(() => clearLegacyStorage(unavailable))
  assert.equal(getDemoUser(unavailable, 'demo'), null)
})
