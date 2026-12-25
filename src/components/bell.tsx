'use client'
import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import { usePlan } from './app'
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
/** Mantiene la bandeja al día, anuncia las incorporaciones y abre lo que se toca en una notificación. */
export function NoticeSync() {
  const { me, session, toast } = usePlan(),
    router = useRouter(),
    list = useNotices()
  useEffect(() => {
    if (session) void watchNotices(me.id)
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
