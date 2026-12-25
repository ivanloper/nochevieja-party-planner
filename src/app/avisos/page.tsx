'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePlan } from '@/components/app'
import { Avatar, Btn, btn, Empty, Header, Icon3D } from '@/components/ui'
import { CATEGORIES, markRead, useNotices } from '@/lib/avisos'
import { fmtShort, fmtTime } from '@/lib/time'

const day = (iso: string) => {
  const d = new Date(iso).toDateString(),
    now = Date.now()
  return d === new Date(now).toDateString()
    ? 'Hoy'
    : d === new Date(now - 864e5).toDateString()
      ? 'Ayer'
      : fmtShort(iso)
}
export default function Notifications() {
  const { eventId, everyone, session } = usePlan(),
    list = useNotices(),
    router = useRouter(),
    [filter, setFilter] = useState('todas')
  const unread = list.filter(n => !n.read_at).length,
    present = CATEGORIES.filter(c => list.some(n => n.category === c[0]))
  const shown = list.filter(n => filter === 'todas' || (filter === 'sin' ? !n.read_at : n.category === filter))
  const days = [...new Set(shown.map(n => day(n.created_at)))]
  return (
    <>
      <Header back title="Avisos" sub={unread ? `${unread} sin leer` : 'Estás al día'} />
      <div className="sin-barra mt-4 flex gap-2 overflow-x-auto px-5 lg:px-0" role="group" aria-label="Filtrar avisos">
        {[['todas', 'Todas'], ['sin', 'Sin leer'], ...present.map(c => [c[0], c[1]])].map(([k, t]) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${filter === k ? 'bg-granate text-white' : 'bg-arena'}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="mx-5 mt-3 flex flex-wrap gap-2 lg:mx-0">
        {unread > 0 && (
          <Btn kind="soft" onClick={() => void markRead(eventId)}>
            Marcar todas como leídas
          </Btn>
        )}
        <Link href="/ajustes/notificaciones/" className={btn('ghost')}>
          Ajustes de notificaciones
        </Link>
      </div>
      {!session && <p className="mx-5 mt-4 text-gris lg:mx-0">Los avisos llegan cuando el plan está conectado.</p>}
      {days.map(d => (
        <section key={d} className="mt-5 px-5 lg:px-0">
          <h2 className="mb-2 font-bold">{d}</h2>
          <ul className="tarjeta divide-y divide-borde/70 overflow-hidden">
            {shown
              .filter(n => day(n.created_at) === d)
              .map(n => (
                <li key={n.id} className="entrar">
                  <button
                    type="button"
                    className={`flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left ${n.read_at ? '' : 'bg-[#fdf1ee]'}`}
                    onClick={() => {
                      void markRead(eventId, [n.id])
                      router.push(n.route)
                    }}
                  >
                    {n.actor_id ? (
                      <Avatar a={everyone.find(m => m.id === n.actor_id)?.avatar ?? '🎅'} size={40} />
                    ) : (
                      <Icon3D e="🔔" size={40} />
                    )}
                    <span className="min-w-0 flex-1">
                      <b className="block text-[15px] leading-tight">{n.title}</b>
                      <span className="block text-[14px] leading-snug">{n.body}</span>
                      <span className="text-[12.5px] text-gris">
                        {fmtTime(n.created_at)}
                        {n.read_at ? '' : ' · sin leer'}
                      </span>
                    </span>
                    {!n.read_at && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-granate" />}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {!shown.length && <Empty e="🔔" title={filter === 'todas' ? 'Todavía no hay avisos' : 'Nada con este filtro'} />}
    </>
  )
}
