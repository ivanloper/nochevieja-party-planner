'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, X } from 'lucide-react'
import { usePlan } from './app'
import { Btn, Icon3D } from './ui'
import { enablePush, needsInstall, pushSupported, restorePush } from '@/lib/push'
import { loadNotices, useNotices, useUnread, watchNotices } from '@/lib/avisos'

// Fuera del componente: la pantalla se vuelve a montar al navegar y no se debe repetir el mismo anuncio
const said = new Set<string>()
export function BellLink() {
  const n = useUnread()
  return (
    <Link
      href="/avisos/"
      aria-label={n ? `Avisos: ${n} sin leer` : 'Avisos'}
      className="relative grid size-12 shrink-0 place-items-center rounded-full bg-white shadow-md"
    >
      <Bell size={22} />
      {n > 0 && (
        <span
          aria-hidden
          className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-granate px-1 text-[11px] font-bold text-white"
        >
          {n > 99 ? '99+' : n}
        </span>
      )}
    </Link>
  )
}
const LATER = 'nochevieja-avisos-luego'
/** En Inicio, mientras este móvil no haya decidido nada sobre las notificaciones. Solo pregunta si se pulsa «Activar». */
export function PushCard() {
  const { session, toast } = usePlan(),
    [show, setShow] = useState<'activar' | 'instalar' | null>(null),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!session || localStorage.getItem(LATER)) return
    if (needsInstall()) setShow('instalar')
    else if (pushSupported() && Notification.permission === 'default') setShow('activar')
  }, [session])
  if (!show) return null
  const later = () => {
    localStorage.setItem(LATER, '1')
    setShow(null)
  }
  const activate = async () => {
    setBusy(true)
    const r = await enablePush()
    setBusy(false)
    setShow(null)
    toast(
      r === 'ok' ? 'Listo: este móvil te avisará' : 'No se han podido activar. Míralo en Ajustes → Notificaciones',
      {
        bad: r !== 'ok',
      },
    )
  }
  return (
    <section aria-label="Activar los avisos" className="tarjeta mx-5 mt-4 p-4 lg:mx-0">
      <div className="flex items-start gap-3">
        <Icon3D e="🔔" size={40} />
        <p className="min-w-0 flex-1 leading-snug">
          <b className="block">Entérate de quién se apunta</b>
          <span className="text-[13px] text-gris">
            {show === 'instalar'
              ? 'En iPhone, añade antes la app a la pantalla de inicio.'
              : 'Tu móvil te avisará aunque tengas la app cerrada.'}
          </span>
        </p>
        <button
          type="button"
          aria-label="Ahora no"
          onClick={later}
          className="grid size-11 shrink-0 place-items-center"
        >
          <X size={18} />
        </button>
      </div>
      {show === 'activar' ? (
        <Btn full className="mt-3" disabled={busy} onClick={() => void activate()}>
          {busy ? 'Activando…' : 'Activar avisos'}
        </Btn>
      ) : (
        <Link href="/ajustes/notificaciones/" className="mt-2 block min-h-11 text-center font-semibold text-granate">
          Ver cómo se activan
        </Link>
      )}
    </section>
  )
}
/** Mantiene la bandeja al día, anuncia las incorporaciones y abre lo que se toca en una notificación. */
export function NoticeSync() {
  const { me, session, toast } = usePlan(),
    router = useRouter(),
    list = useNotices()
  useEffect(() => {
    if (session)
      void watchNotices(me.id)
        .then(restorePush)
        .catch(() => {})
  }, [me.id, session])
  useEffect(() => {
    const message = (e: MessageEvent) => {
      if (e.data?.tipo === 'abrir') router.push(e.data.url)
      else if (e.data?.tipo === 'aviso') void loadNotices()
    }
    const visible = () => {
      if (document.visibilityState === 'visible') void loadNotices()
    }
    navigator.serviceWorker?.addEventListener('message', message)
    document.addEventListener('visibilitychange', visible)
    return () => {
      navigator.serviceWorker?.removeEventListener('message', message)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [router])
  useEffect(() => {
    for (const n of list)
      if (
        n.kind === 'participant.joined' &&
        !n.read_at &&
        !said.has(n.id) &&
        Date.now() - Date.parse(n.created_at) < 120_000
      ) {
        said.add(n.id)
        toast(`🎉 ${n.body}`)
      }
  }, [list, toast])
  return null
}
