'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePlan, useShared } from '@/components/app'
import { useFacts } from '@/components/shop'
import { AddFab } from '@/components/items'
import { Tabs } from '@/components/tabs'
import { Avatar, btn, Garland, Header, Progress } from '@/components/ui'
import { consolidate, summary, type Summary } from '@/lib/entries'
import { MAX_MEMBERS } from '@/lib/plan'

const FILTERS: [string, string, (s: Summary) => boolean][] = [
  ['todos', 'Todos', () => true],
  ['quiere', 'Quiere comprar', s => s.wants > 0],
  ['lleva', 'Lleva cosas', s => s.brings > 0],
  ['confirmar', 'Pendiente de confirmar', s => s.unconfirmed > 0],
  ['listo', 'Todo preparado', s => s.ready],
]
export default function People() {
  const { me, members, event } = usePlan(),
    shared = useShared(),
    facts = useFacts(),
    items = facts.items,
    [filter, setFilter] = useState('todos')
  // Cuenta quien ha entrado de verdad; las plazas reservadas sin usar se ven en Organizar
  const joined = members.filter(m => m.claimed_at || m.role === 'owner'),
    reserved = members.length - joined.length
  // Primero quien acaba de entrar: es a quien se viene a buscar
  const people = [...joined]
      .sort((a, b) => (b.claimed_at ?? '').localeCompare(a.claimed_at ?? ''))
      .map(m => ({ m, s: summary(m.id, facts) })),
    pass = FILTERS.find(f => f[0] === filter)![2]
  const groups = consolidate(facts),
    shown = people.filter(p => pass(p.s))
  // Aportación: algo que la persona lleva o una compra que ha registrado. Pedir no es aportar.
  const contributions = (id: string) =>
    items.filter(i => i.owner_id === id && i.entry_type === 'bring').length +
    facts.purchases.filter(p => p.member_id === id && !p.deleted_at).length
  const common = new Set(items.filter(i => i.entry_type === 'common').map(i => i.id)),
    inCommon = (id: string) =>
      shared.purchaseMembers.some(
        p => p.member_id === id && p.status === 'confirmado' && !p.deleted_at && common.has(p.item_id),
      )
  // Necesidad: un producto que alguien ha pedido o propuesto. El catálogo sin pedir no cuenta.
  const needs = groups.filter(g => g.demands.some(d => d.member))
  const count = (f: (p: (typeof people)[number]) => boolean) => people.filter(f).length
  const figures: [number, string][] = [
    [joined.length, 'participantes'],
    [count(p => p.s.wants > 0), 'han pedido algo'],
    [count(p => contributions(p.m.id) > 0), 'han aportado'],
    [count(p => inCommon(p.m.id)), 'en compras comunes'],
    [count(p => p.s.tasks > 0), 'con tareas'],
    [count(p => !p.s.total && !contributions(p.m.id) && !inCommon(p.m.id)), 'sin empezar'],
    [needs.length, 'necesidades distintas'],
    [needs.filter(g => g.pending > 0).length, 'por comprar'],
    [needs.filter(g => g.pending === 0).length, 'resueltas'],
  ]
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        title={`Los ${joined.length === 1 ? 'participantes' : `${joined.length} participantes`}`}
        sub={`${joined.length} de ${event.max_members ?? MAX_MEMBERS} plazas${reserved ? ` · ${reserved} ${reserved === 1 ? 'reservada' : 'reservadas'} sin entrar` : ''}`}
      />
      <Tabs />
      <dl className="tarjeta mx-5 mt-4 grid grid-cols-3 gap-y-3 py-3.5 text-center lg:mx-0">
        {figures.map(([n, t]) => (
          <div key={t} className="px-1.5">
            <dd className="text-xl font-extrabold">{n}</dd>
            <dt className="text-[11.5px] leading-tight text-gris">{t}</dt>
          </div>
        ))}
      </dl>
      <div
        className="sin-barra mt-4 flex gap-2 overflow-x-auto px-5 lg:px-0"
        role="group"
        aria-label="Filtrar participantes"
      >
        {FILTERS.map(([k, t]) => (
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
      <ul className="mt-3 grid grid-cols-2 gap-3 px-5 lg:grid-cols-4 lg:px-0">
        {shown.map(({ m, s }) => (
          <li key={m.id} className="entrar">
            <Link
              href={`/participantes/ver/?id=${m.id}`}
              className="tarjeta pulsar flex h-full flex-col items-center p-3.5 text-center"
            >
              <Avatar a={m.avatar} size={58} />
              <b className="mt-2 line-clamp-2 w-full leading-tight break-words">
                {m.display_name}
                {m.id === me.id && ' (tú)'}
              </b>
              {me.role === 'owner' && m.username && (
                <span className="w-full truncate text-[12px] text-gris">@{m.username}</span>
              )}
              <span className="mt-1 text-[12.5px] leading-snug text-gris">
                Quiere {s.wants} · Lleva {s.brings}
                <br />
                Comparte {s.shareable} · Tareas {s.pendingTasks}
                <br />
                {contributions(m.id)} {contributions(m.id) === 1 ? 'aportación' : 'aportaciones'}
              </span>
              <span className="mt-2 w-full">
                <Progress v={s.total ? s.done / s.total : 0} label={`Preparación de ${m.display_name}`} />
              </span>
              <span className={`mt-1.5 text-[12px] font-semibold ${s.ready ? 'text-pino' : 'text-gris'}`}>
                {s.ready ? 'Todo preparado' : s.pending ? `${s.pending} pendientes` : 'Sin apuntar nada'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mx-5 mt-3 text-[12.5px] leading-snug text-gris lg:mx-0">
        Necesidad: un producto distinto que alguien ha pedido. Aportación: algo que se lleva o una compra registrada.
      </p>
      {!shown.length && <p className="py-8 text-center text-gris">Nadie encaja con este filtro.</p>}
      {me.role === 'owner' && (
        <div className="mt-5 px-5 lg:px-0">
          <Link href="/organizar/" className={btn('soft', true)}>
            Organizar participantes e invitaciones
          </Link>
        </div>
      )}
      <AddFab />
    </>
  )
}
