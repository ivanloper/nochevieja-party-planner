'use client'
import { useState } from 'react'
import { Search } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { AddFab, ItemSheet } from '@/components/items'
import { done, interest, useReply } from '@/components/shop'
import { Tabs } from '@/components/tabs'
import { Empty, Garland, Header, Icon3D } from '@/components/ui'
import { remove } from '@/lib/db'
import { fmtAmount, isShopping, responseOf } from '@/lib/entries'
import { CATEGORIES, norm } from '@/lib/icons'
import type { Item } from '@/lib/types'

const SHOW = [
  ['todos', 'Todos'],
  ['sin', 'Sin responder'],
  ['quiero', 'Los quiero'],
  ['mios', 'Míos'],
] as const

/** El catálogo compartido: cualquiera añade un producto y cada persona responde por sí misma. */
export default function Catalog() {
  const { me, nameOf } = usePlan(),
    items = useRows('items'),
    responses = useRows('responses'),
    reply = useReply()
  const [q, setQ] = useState(''),
    [show, setShow] = useState<(typeof SHOW)[number][0]>('todos'),
    [cat, setCat] = useState(''),
    [edit, setEdit] = useState<Item | null>(null),
    [add, setAdd] = useState(false)
  const all = items
    .filter(i => i.entry_type === 'product' && isShopping(i))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const seen = all.filter(i => {
    const mine = responseOf(i.id, me.id, responses)?.response
    return (
      (!q || norm(i.name + ' ' + i.brand).includes(norm(q))) &&
      (!cat || i.category === cat) &&
      (show === 'todos' ||
        (show === 'sin' && !mine) ||
        (show === 'quiero' && mine === 'quiero') ||
        (show === 'mios' && i.created_by === me.id))
    )
  })
  const cats = CATEGORIES.filter(c => all.some(i => i.category === c.key))
  const answer = async (i: Item, v: 'quiero' | 'paso') => {
    const mine = responseOf(i.id, me.id, responses)
    if (mine?.response === v) await remove('responses', mine.id)
    else {
      await reply(i, v)
      done()
    }
  }
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header title="Catálogo" sub="Todo lo que ha propuesto el grupo. Di qué quieres y qué no." />
      <Tabs />
      <div className="mt-4 px-5 lg:max-w-lg lg:px-0">
        <label className="relative block">
          <Search size={18} className="absolute top-1/2 left-4 -translate-y-1/2 text-gris" aria-hidden />
          <input
            className="campo !pl-11"
            aria-label="Buscar en el catálogo"
            placeholder="Buscar un producto"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </label>
      </div>
      <div className="sin-barra mt-3 flex gap-2 overflow-x-auto px-5 lg:px-0" role="group" aria-label="Qué ver">
        {SHOW.map(([k, t]) => (
          <button
            key={k}
            type="button"
            aria-pressed={show === k}
            onClick={() => setShow(k)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${show === k ? 'bg-granate text-white' : 'bg-arena'}`}
          >
            {t}
          </button>
        ))}
      </div>
      {cats.length > 1 && (
        <div className="mt-2 px-5 lg:max-w-xs lg:px-0">
          <select
            aria-label="Filtrar por categoría"
            className="campo"
            value={cat}
            onChange={e => setCat(e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {cats.map(c => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <ul className="mt-3 space-y-3 px-5 lg:grid lg:grid-cols-3 lg:gap-3 lg:space-y-0 lg:px-0">
        {seen.map(i => {
          const mine = responseOf(i.id, me.id, responses),
            n = interest(i, responses)
          return (
            <li key={i.id} className="tarjeta p-3.5" data-testid="producto">
              <button
                type="button"
                onClick={() => setEdit(i)}
                aria-label={`Abrir ${i.name}`}
                className="flex w-full items-center gap-3 text-left"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-marfil">
                  <Icon3D e={i.icon} size={40} />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[16px] leading-snug">{i.name}</b>
                  <span className="block text-[13px] text-gris">
                    {CATEGORIES.find(c => c.key === i.category)?.label ?? 'Otros'} ·{' '}
                    {i.created_by
                      ? `Lo ha añadido ${i.created_by === me.id ? 'tú' : nameOf(i.created_by)}`
                      : 'Lista común'}
                  </span>
                  <span className="block text-[13px] font-semibold">
                    {n.want ? `${n.want} lo ${n.want === 1 ? 'quiere' : 'quieren'}` : 'Nadie lo ha pedido aún'}
                    {n.pass > 0 && ` · ${n.pass} ${n.pass === 1 ? 'pasa' : 'pasan'}`}
                    {mine?.response === 'quiero' && (
                      <span className="text-pino"> · Tú: {fmtAmount(mine.quantity, mine.unit)}</span>
                    )}
                  </span>
                </span>
              </button>
              <div className="mt-2.5 grid grid-cols-2 gap-2" role="group" aria-label={`Mi respuesta sobre ${i.name}`}>
                {(
                  [
                    ['quiero', 'Lo quiero'],
                    ['paso', 'Paso'],
                  ] as const
                ).map(([v, t]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={mine?.response === v}
                    onClick={() => void answer(i, v)}
                    className={`pulsar min-h-12 rounded-full text-sm font-semibold ${mine?.response === v ? 'bg-granate text-white shadow-boton' : 'bg-arena'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </li>
          )
        })}
      </ul>
      {!seen.length && (
        <div className="mt-4">
          <Empty e="🛍️" title={all.length ? 'Nada coincide' : 'El catálogo está vacío'}>
            Añade un producto con el botón «+».
          </Empty>
        </div>
      )}
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
      <ItemSheet open={add} type="product" onClose={() => setAdd(false)} />
      <AddFab />
    </>
  )
}
