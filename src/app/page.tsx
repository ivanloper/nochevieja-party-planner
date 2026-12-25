'use client'
import { BellLink, PushCard } from '@/components/bell'
import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Clock, MapPin, Plus, Search, SlidersHorizontal, Users } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { Avatar, Icon3D, Lights, More, Photo, Row, Section } from '@/components/ui'
import { Countdown } from '@/components/countdown'
import { AddFab, ItemRow, ItemSheet, sortItems } from '@/components/items'
import { useFacts } from '@/components/shop'
import { summary } from '@/lib/entries'
import { ListCard } from '@/components/lists'
import { CATEGORIES } from '@/lib/icons'
import { RECIPES } from '@/content/recipes'
import { ago, fmtTime, now } from '@/lib/time'
import type { Item, List } from '@/lib/types'
export default function Home() {
  const { me, nameOf, everyone } = usePlan(),
    lists = useRows('lists')
      .filter(l => !l.archived_at)
      .sort((a, b) => a.sort_order - b.sort_order),
    items = useRows('items'),
    plan = useRows('timeline'),
    stay = useRows('accommodation')[0],
    activity = useRows('activity')
  const [add, setAdd] = useState<List | null>(null),
    [edit, setEdit] = useState<Item | null>(null)
  const live = new Set(lists.map(l => l.id)),
    my = summary(me.id, useFacts())
  const mine = items
    .filter(i => !i.completed && live.has(i.list_id))
    .sort((a, b) => Number(b.assigned_to === me.id) - Number(a.assigned_to === me.id) || sortItems(a, b))
    .slice(0, 4)
  const next = plan
    .filter(p => !p.done && new Date(p.starts_at).getTime() > now() - 3600_000)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0]
  const news = activity.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4)
  return (
    <>
      <header className="flex items-start justify-between gap-4 px-5 pt-[max(14px,env(safe-area-inset-top))] lg:px-0 lg:pt-8">
        <div>
          <p className="text-[15px] text-gris">Hola, {me.display_name}, ¡ya queda menos!</p>
          <h1 className="mt-0.5 font-gala text-[32px] leading-[1.06] font-semibold lg:text-5xl">
            Preparamos Nochevieja
          </h1>
          <p className="mt-1 text-[14px] text-gris">Vamos a preparar una Nochevieja inolvidable.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <BellLink />
          <Link href="/ajustes/" aria-label="Tu perfil">
            <Avatar a={me.avatar} size={48} />
          </Link>
        </div>
      </header>
      <Link
        href="/buscar/"
        className="mx-5 mt-4 flex h-[54px] items-center gap-3 rounded-full bg-white pr-1.5 pl-5 text-[15px] text-gris shadow-suave lg:mx-0"
      >
        <Search size={20} className="text-tinta" />
        <span className="flex-1 truncate">Busca productos, recetas, looks…</span>
        <span className="grid size-[42px] place-items-center rounded-full bg-granate text-white">
          <SlidersHorizontal size={18} />
        </span>
      </Link>
      <div className="relative mt-1">
        <Lights className="h-9 md:hidden" />
        <div aria-hidden className="hidden md:flex">
          {[0, 1, 2].map(i => (
            <Lights key={i} className="h-auto min-w-0 flex-1" />
          ))}
        </div>
        <nav
          aria-label="Categorías"
          className="sin-barra -mt-3 flex gap-3.5 overflow-x-auto px-5 pt-1 pb-2 lg:justify-between lg:px-0"
        >
          <Link href="/listas/" className="w-[62px] shrink-0 text-center text-[13px] font-semibold text-granate">
            <span className="pulsar mx-auto mb-1.5 grid size-[58px] place-items-center rounded-full bg-granate text-white shadow-boton">
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <circle cx="7" cy="7" r="3.6" />
                <circle cx="17" cy="7" r="3.6" />
                <circle cx="7" cy="17" r="3.6" />
                <circle cx="17" cy="17" r="3.6" />
              </svg>
            </span>
            Todas
          </Link>
          {CATEGORIES.slice(0, 8).map(c => (
            <Link
              key={c.key}
              href={`/categoria/?c=${c.key}`}
              className="w-[66px] shrink-0 text-center text-[13px] font-medium"
            >
              <span className="pulsar mx-auto mb-1.5 grid size-[58px] place-items-center rounded-full bg-white shadow-suave">
                <Icon3D e={c.icon} size={37} />
              </span>
              {c.label}
            </Link>
          ))}
        </nav>
      </div>
      <PushCard />
      <div className="mt-3">
        <Countdown />
      </div>
      <Link href="/mi/" className="tarjeta pulsar mx-5 mt-4 flex items-center gap-3.5 p-3.5 lg:mx-0">
        <Icon3D e="🎒" size={44} />
        <span className="min-w-0 flex-1">
          <b className="block leading-tight">Mi actividad</b>
          <span className="mt-0.5 block text-[13px] leading-snug text-gris">
            {my.total
              ? `Tienes ${my.pending} ${my.pending === 1 ? 'cosa pendiente' : 'cosas pendientes'} y llevas ${my.brings} ${my.brings === 1 ? 'objeto' : 'objetos'}.`
              : 'Apunta lo que quieres y lo que vas a llevar.'}
          </span>
        </span>
        <ChevronRight className="text-gris" />
      </Link>
      <Section title="Listas destacadas" more={<More href="/listas/">Ver todas</More>}>
        {lists.length ? (
          <Row>
            {lists.slice(0, 6).map(l => (
              <ListCard key={l.id} list={l} items={items.filter(i => i.list_id === l.id)} onAdd={() => setAdd(l)} />
            ))}
          </Row>
        ) : (
          <Link href="/listas/" className="tarjeta mx-5 flex min-h-20 items-center gap-3 p-4 font-semibold lg:mx-0">
            <Plus />
            Crea tu primera lista
          </Link>
        )}
      </Section>
      <Section title="La noche es para jugar" className="!mt-3">
        <div className="grid grid-cols-2 gap-3 px-5 lg:grid-cols-4 lg:px-0">
          {(
            [
              ['/juegos/', '🎲', 'Juegos y retos', 'Dados, brindis y risas'],
              ['/fotos/', '📸', 'Fotos navideñas', 'Marcos, gorros y retos'],
              ['/mensajes/', '💌', 'Mensajes bonitos', 'Diles lo que valen'],
              ['/menu/', '🍽️', 'Menú con lo comprado', 'Omnívoro o vegetariano'],
            ] as const
          ).map(([h, i, t, s]) => (
            <Link key={h} href={h} className="tarjeta pulsar flex min-h-[132px] flex-col justify-between p-4">
              <Icon3D e={i} size={50} />
              <span>
                <b className="block leading-tight">{t}</b>
                <span className="mt-0.5 block text-[13px] leading-snug text-gris">{s}</span>
              </span>
            </Link>
          ))}
        </div>
      </Section>
      <div className="lg:grid lg:grid-cols-2 lg:gap-8">
        <Section title="Preparativos pendientes" more={<More href="/listas/">Ver todos</More>}>
          <div className="px-5 lg:px-0">
            {mine.length ? (
              <ul className="tarjeta overflow-hidden">
                {mine.map(i => (
                  <ItemRow key={i.id} item={i} onEdit={() => setEdit(i)} />
                ))}
              </ul>
            ) : (
              <div className="tarjeta flex items-center gap-4 p-4">
                <Icon3D e="🏆" size={48} />
                <p className="font-semibold">No queda nada pendiente. ¡A disfrutar!</p>
              </div>
            )}
          </div>
        </Section>
        <Section title="Alojamiento y plan" more={<More href="/plan/">Cronología</More>}>
          <div className="space-y-3 px-5 lg:px-0">
            <Link href="/alojamiento/" className="tarjeta flex items-center gap-3.5 p-2.5">
              <Photo k="salon" alt="" className="size-[86px] rounded-[16px]" />
              <span className="min-w-0 flex-1">
                <b className="block truncate">{stay?.name ?? 'Dónde lo celebráis'}</b>
                <span className="mt-0.5 flex items-center gap-1 text-[13px] text-gris">
                  <MapPin size={14} className="shrink-0" />
                  <span className="truncate">{stay?.address || 'Añade la dirección y los horarios'}</span>
                </span>
                {stay?.checkin_at && (
                  <span className="mt-1.5 flex items-center gap-1 text-[13px] font-semibold text-pino">
                    <Clock size={14} />
                    Entrada desde las {fmtTime(stay.checkin_at)}
                  </span>
                )}
              </span>
              <span className="mr-1.5 grid size-10 place-items-center rounded-full bg-granate text-white">
                <ChevronRight size={20} />
              </span>
            </Link>
            {next && (
              <Link href="/plan/" className="tarjeta flex items-center gap-3.5 p-3.5">
                <Icon3D e={next.icon} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="text-[13px] text-gris">Lo siguiente, a las {fmtTime(next.starts_at)}</span>
                  <b className="block truncate">{next.title}</b>
                </span>
                <ChevronRight className="text-gris" />
              </Link>
            )}
            <Link href="/votaciones/" className="tarjeta flex items-center gap-3.5 p-3.5">
              <Icon3D e="🗳️" size={42} />
              <span className="flex-1">
                <b className="block">Votaciones</b>
                <span className="text-[13px] text-gris">Decidid la cena, la música o la hora</span>
              </span>
              <ChevronRight className="text-gris" />
            </Link>
            <Link href="/mapa/" className="tarjeta flex items-center gap-3.5 p-3.5">
              <Icon3D e="🗺️" size={42} />
              <span className="flex-1">
                <b className="block">Mapa y ayuda</b>
                <span className="text-[13px] text-gris">Supermercados, farmacias y emergencias</span>
              </span>
              <ChevronRight className="text-gris" />
            </Link>
          </div>
        </Section>
      </div>
      <Section title="Para la cena" more={<More href="/ideas/">Más ideas</More>}>
        <Row>
          {RECIPES.slice(0, 8).map(r => (
            <Link key={r.key} href={`/ideas/receta/?k=${r.key}`} className="tarjeta w-[232px] shrink-0 snap-start p-2">
              <Photo k={r.image!} alt={r.title} className="h-36 w-full rounded-[16px]" />
              <span className="block px-2 pt-2.5 pb-2">
                <b className="block truncate">{r.title}</b>
                <span className="mt-1 flex items-center gap-3 text-[13px] text-gris">
                  <span className="flex items-center gap-1">
                    <Clock size={14} />
                    {r.time} min
                  </span>
                  <span className="flex items-center gap-1">
                    <Users size={14} />
                    {r.servings}
                  </span>
                  {r.diet === 'vegetariano' && <span className="font-semibold text-pino">Vegetariano</span>}
                </span>
              </span>
            </Link>
          ))}
        </Row>
      </Section>
      <Section title="Un toque rojo" more={<More href="/ideas/?t=looks">Ver looks</More>} className="!mt-2">
        <Link
          href="/ideas/?t=looks"
          className="relative mx-5 block overflow-hidden rounded-[24px] shadow-suave lg:mx-0"
        >
          <Photo k="rojo" alt="Persona con jersey rojo" className="h-52 w-full object-[50%_30%] lg:h-72" />
          <span className="absolute inset-0 bg-gradient-to-t from-[#4a0815]/85 to-transparent" />
          <span className="absolute inset-x-5 bottom-4 text-white">
            <b className="block text-xl">Un toque rojo para empezar el año</b>
            <span className="text-sm text-white/90">La tradición más divertida, y siempre opcional.</span>
          </span>
        </Link>
      </Section>
      {news.length > 0 && (
        <Section title="Últimos movimientos" more={<More href="/actividad/">Ver historial</More>}>
          <ul className="tarjeta mx-5 divide-y divide-borde/70 px-4 lg:mx-0">
            {news.map(a => (
              <li key={a.id} className="flex items-center gap-3 py-3">
                <Avatar a={everyone.find(m => m.id === a.member_id)?.avatar} size={36} />
                <p className="flex-1 text-[14px] leading-snug">
                  <b>{nameOf(a.member_id)}</b> {a.verb} <b>{a.subject}</b>
                  <span className="block text-[13px] text-gris">{ago(a.created_at)}</span>
                </p>
                <Icon3D e={a.icon} size={28} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      <img src="/muerdago.webp" alt="" width={120} className="balancea mx-auto mt-6 lg:hidden" />
      <ItemSheet open={!!add} list={add ?? undefined} onClose={() => setAdd(null)} />
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
      <AddFab />
    </>
  )
}
