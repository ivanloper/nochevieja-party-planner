import { deviceName } from './plan'
import { functionUrl, supabase } from './supabase'
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const standalone = () =>
  matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone
/** En iPhone y iPad las notificaciones solo existen con la app añadida a la pantalla de inicio. */
export const needsInstall = () =>
  typeof window !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent) && !standalone()
/** Quien los desactiva en Ajustes no debe volver a recibirlos al entrar de nuevo. */
export const SILENCED = 'nochevieja-sin-avisos'
export type PushResult = 'ok' | 'denegado' | 'no-disponible' | 'instalar'
export async function enablePush(): Promise<PushResult> {
  if (needsInstall()) return 'instalar'
  if (!pushSupported() || !supabase) return 'no-disponible'
  if ((await Notification.requestPermission()) !== 'granted') return 'denegado'
  if (!(await supabase.auth.getSession()).data.session) return 'no-disponible'
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, r) => setTimeout(() => r(new Error('sin SW')), 6000)),
    ])
    const { publicKey } = await fetch(functionUrl('aviso-medianoche')).then(r => {
      if (!r.ok) throw new Error('función no disponible')
      return r.json()
    })
    let sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) }))
    const save = (s: PushSubscription) => {
      const j = s.toJSON()
      return supabase!
        .from('push_subscriptions')
        .upsert(
          { endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, device_name: deviceName() },
          { onConflict: 'endpoint' },
        )
    }
    let { error } = await save(sub)
    if (error) {
      // la suscripción era de otra sesión de este móvil: se crea una nueva
      await sub.unsubscribe()
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) })
      ;({ error } = await save(sub))
    }
    if (error) return 'no-disponible'
    localStorage.removeItem(SILENCED)
    return 'ok'
  } catch {
    return 'no-disponible'
  }
}
/** La dirección push de este móvil, si está activado. Nunca se enseña. */
export async function currentEndpoint(): Promise<string | null> {
  if (!pushSupported() || Notification.permission !== 'granted') return null
  return (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.endpoint ?? null
}
/** Cerrar sesión borra la suscripción de este móvil. Al volver a entrar se recupera sola, pero solo con el permiso
    que ya estaba dado: esto nunca abre la pregunta del navegador. */
export async function restorePush() {
  if (!pushSupported() || Notification.permission !== 'granted' || localStorage.getItem(SILENCED)) return
  await enablePush()
}
export async function disablePush() {
  const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription()
  if (!sub) return
  await supabase?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}
