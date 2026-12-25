import { beforeEach, describe, expect, it, vi } from 'vitest'

const upsert = vi.fn(async () => ({ error: null }))
vi.mock('@/lib/supabase', () => ({
  functionUrl: () => 'https://ejemplo.test/funcion',
  supabase: { auth: { getSession: async () => ({ data: { session: {} } }) }, from: () => ({ upsert }) },
}))
vi.mock('@/lib/plan', () => ({ deviceName: () => 'Android' }))

const ask = vi.fn()
function phone(permission: NotificationPermission, silenced = false) {
  const store = new Map(silenced ? [['nochevieja-sin-avisos', '1']] : [])
  ask.mockResolvedValue(permission)
  const sub = { toJSON: () => ({ endpoint: 'https://push.test/1', keys: { p256dh: 'a', auth: 'b' } }) }
  const pushManager = { getSubscription: async () => null, subscribe: async () => sub }
  vi.stubGlobal('window', { PushManager: 1, Notification: 1 })
  vi.stubGlobal('navigator', { userAgent: 'Android', serviceWorker: { ready: Promise.resolve({ pushManager }) } })
  vi.stubGlobal('Notification', { permission, requestPermission: ask })
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    removeItem: (k: string) => store.delete(k),
  })
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ publicKey: 'BAAA' }) }))
}

describe('recuperar las notificaciones al volver a entrar', () => {
  beforeEach(() => {
    upsert.mockClear()
    ask.mockReset()
    vi.unstubAllGlobals()
  })
  const restore = async () => (await import('@/lib/push')).restorePush()

  it('con el permiso ya dado, guarda otra vez la suscripción de este móvil', async () => {
    phone('granted')
    await restore()
    expect(upsert).toHaveBeenCalledOnce()
  })
  it('sin permiso todavía, no pregunta nada', async () => {
    phone('default')
    await restore()
    expect([ask.mock.calls.length, upsert.mock.calls.length]).toEqual([0, 0])
  })
  it('respeta a quien las desactivó en Ajustes', async () => {
    phone('granted', true)
    await restore()
    expect(upsert).not.toHaveBeenCalled()
  })
})
