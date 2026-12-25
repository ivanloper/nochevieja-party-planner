'use client'
import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { useRows } from '@/components/app'
import { useFavs } from '@/components/fav'
import { Empty, Icon3D, Photo, RoundBtn } from '@/components/ui'
import { ItemRow, ItemSheet } from '@/components/items'
import { matches } from '@/lib/icons'
import { RECIPES, fromOwn } from '@/content/recipes'
import { LOOKS } from '@/content/looks'
import { PARTY } from '@/party.config'
import { PARTY_GAMES } from '@/content/games'
import type { Item } from '@/lib/types'
const PAGES: [string, string, string][] = [
  ['Escanear ticket', '/tickets/', '🧾'],
  ['Todo lo comprado', '/compra/?v=comprado', '🛒'],
  ['Menú con lo comprado', '/menu/', '🍽️'],
  ['Música de la noche', '/ideas/?t=musica', '🎧'],
  ['Fotos navideñas', '/fotos/', '📸'],
  ['Mensajes bonitos', '/mensajes/', '💌'],
  ['Alojamiento', '/alojamiento/', '🏠'],
  ['Cronología de la noche', '/plan/', '🗓️'],
  ['Emergencias 112', '/mapa/', '🚑'],
  ['Catálogo de productos', '/catalogo/', '🛍️'],
  ['Mi actividad', '/mi/', '🎒'],
  ['Invitar con QR', '/organizar/', '🔑'],
  ['Alarma de medianoche', '/ajustes/', '⏰'],
  ['Manual y vídeos', '/manual/', '📘'],
]
export default function SearchPage() {
  const r = useRouter(),
    [q, setQ] = useState(''),
    items = useRows('items'),
    lists = useRows('lists'),
    own = useRows('recipes').map(fromOwn),
    looks = [
      ...LOOKS,
      ...useRows('looks')
        .filter(l => !l.deleted_at)
        .map(l => ({ key: l.id, title: l.title, items: l.items, icon: l.gender === 'mujer' ? '👗' : '🤵' })),
    ],
    favs = useFavs().filter(f => !f.deleted_at),
    [edit, setEdit] = useState<Item | null>(null)
  const on = q.trim().length > 1,
    live = new Set(lists.map(l => l.id)),
    recipes = [...RECIPES, ...own]
  const I = on ? items.filter(i => live.has(i.list_id) && matches(i.name + ' ' + i.notes, q)).slice(0, 12) : [],
    L = on
      ? lists.filter(l => matches(l.name + ' ' + l.description, q))
      : favs.filter(f => f.kind === 'lista').flatMap(f => lists.find(l => l.id === f.ref) ?? [])
  const R = on
      ? recipes.filter(x => matches(x.title + ' ' + x.ingredients.map(i => i.name).join(' '), q))
      : favs.filter(f => f.kind === 'receta').flatMap(f => recipes.find(x => x.key === f.ref) ?? []),
    K = on
      ? looks.filter(l => matches(l.title + ' ' + l.items.join(' '), q))
      : favs.filter(f => f.kind === 'look').flatMap(f => looks.find(x => x.key === f.ref) ?? [])
  const P = on ? [...PARTY.shops, ...PARTY.clinics].filter(x => matches(x.name + ' ' + x.address, q)) : [],
    G = on ? PARTY_GAMES.filter(g => matches(g.title, q)) : [],
    A = PAGES.filter(p => !on || matches(p[0], q))
  const none = on && ![I, L, R, K, P, G, A].some(x => x.length)
  const Line = ({ h, pic, t }: { h: string; pic: ReactNode; t: string }) => (
    <li>
      <Link href={h} className="flex min-h-15 items-center gap-3.5 px-3.5 py-2 font-semibold">
        {pic}
        <span className="min-w-0 truncate">{t}</span>
      </Link>
    </li>
  )
  const Box = ({ t, children, show }: { t: string; children: ReactNode; show: boolean }) =>
    show ? (
      <section className="mt-5 px-5 lg:px-0">
        <h2 className="mb-2 font-bold">{t}</h2>
        <ul className="tarjeta divide-y divide-borde/70 overflow-hidden">{children}</ul>
      </section>
    ) : null
  return (
    <>
      <div className="flex items-center gap-3 px-5 pt-[max(16px,env(safe-area-inset-top))] lg:px-0 lg:pt-8">
        <RoundBtn label="Volver" onClick={() => r.back()}>
          <ChevronLeft size={21} />
        </RoundBtn>
        <h1 className="sr-only">Buscar</h1>
        <input
          autoFocus
          type="search"
          className="campo !rounded-full !px-5"
          aria-label="Buscar en todo"
          placeholder="Productos, recetas, looks, sitios…"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </div>
      {none && (
        <div className="mt-6">
          <Empty e="👀" title="No aparece nada">
            Prueba con otra palabra o con el singular.
          </Empty>
        </div>
      )}
      <Box t="Productos" show={I.length > 0}>
        {I.map(i => (
          <ItemRow key={i.id} item={i} onEdit={() => setEdit(i)} />
        ))}
      </Box>
      <Box t={on ? 'Listas' : 'Tus listas favoritas'} show={L.length > 0}>
        {L.map(l => (
          <Line key={l.id} h={`/listas/ver/?id=${l.id}`} pic={<Icon3D e={l.icon} size={36} />} t={l.name} />
        ))}
      </Box>
      <Box t={on ? 'Recetas' : 'Tus recetas favoritas'} show={R.length > 0}>
        {R.map(x => (
          <Line
            key={x.key}
            h={`/ideas/receta/?k=${x.key}`}
            pic={x.image ? <Photo k={x.image} className="size-11 rounded-xl" /> : <Icon3D e="🍽️" size={36} />}
            t={x.title}
          />
        ))}
      </Box>
      <Box t={on ? 'Looks' : 'Tus looks favoritos'} show={K.length > 0}>
        {K.map(x => (
          <Line key={x.key} h="/ideas/?t=looks" pic={<Icon3D e={x.icon} size={36} />} t={x.title} />
        ))}
      </Box>
      <Box t="Sitios" show={P.length > 0}>
        {P.map(x => (
          <Line key={x.name} h="/mapa/" pic={<Icon3D e={'icon' in x ? x.icon : '🏥'} size={36} />} t={x.name} />
        ))}
      </Box>
      <Box t="Juegos" show={G.length > 0}>
        {G.map(x => (
          <Line key={x.key} h="/juegos/" pic={<Icon3D e={x.icon} size={36} />} t={x.title} />
        ))}
      </Box>
      <Box t={on ? 'Secciones' : 'Ir directamente a'} show={A.length > 0}>
        {A.map(([t, h, i]) => (
          <Line key={t} h={h} pic={<Icon3D e={i} size={36} />} t={t} />
        ))}
      </Box>
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
    </>
  )
}
