'use client'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowUpDown,
  Archive,
  CircleCheck,
  Copy,
  EllipsisVertical,
  Eye,
  EyeOff,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { ActionBar, Btn, Empty, Header, Icon3D, Photo, Progress, RoundBtn, Sheet, Stats } from '@/components/ui'
import { ItemRow, ItemSheet, newItem, progress, sortItems } from '@/components/items'
import { ListSheet, listPhoto } from '@/components/lists'
import { Fav } from '@/components/fav'
import { insert, remove, restore, update } from '@/lib/db'
import { CATEGORIES, matches } from '@/lib/icons'
import { grapes } from '@/lib/menu'
import type { Item, List } from '@/lib/types'
export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  )
}
function View() {
  const id = useSearchParams().get('id'),
    r = useRouter(),
    { eventId, me, event, people, toast } = usePlan()
  const lists = useRows('lists'),
    list = lists.find(l => l.id === id),
    items = useRows('items')
      .filter(i => i.list_id === id)
      .sort(sortItems)
  const [add, setAdd] = useState(false),
    [edit, setEdit] = useState<Item | null>(null),
    [menu, setMenu] = useState(false),
    [form, setForm] = useState(false),
    [q, setQ] = useState(''),
    [find, setFind] = useState(false),
    [hide, setHide] = useState(false),
    [order, setOrder] = useState(false),
    [cat, setCat] = useState('')
  if (!list)
    return (
      <>
        <Header title="Lista no encontrada" back="/listas/" />
        <div className="mt-6">
          <Empty e="📝" title="Esta lista ya no existe">
            Puede que alguien la haya eliminado.
          </Empty>
        </div>
      </>
    )
  const p = progress(items),
    cats = CATEGORIES.filter(c => items.some(i => i.category === c.key))
  const seen = items.filter(
      i => (!hide || !i.completed) && (!q || matches(i.name + ' ' + i.notes, q)) && (!cat || i.category === cat),
    ),
    pending = seen.filter(i => !i.completed),
    done = seen.filter(i => i.completed)
  const owner = me.role === 'owner' || list.created_by === me.id,
    others = items.some(i => i.owner_id && i.owner_id !== me.id)
  const plain = items.filter(i => !i.completed).sort((a, b) => a.sort_order - b.sort_order)
  const move = (n: number, d: number) => {
    const a = [...plain]
    const [x] = a.splice(n, 1)
    a.splice(n + d, 0, x)
    a.forEach((i, k) => {
      if (i.sort_order !== k) void update('items', i.id, { sort_order: k })
    })
  }
  const duplicate = async () => {
    const l: List = {
      ...list,
      id: crypto.randomUUID(),
      name: `${list.name} (copia)`.slice(0, 80),
      created_by: me.id,
      sort_order: Math.max(...lists.map(x => x.sort_order)) + 1,
      archived_at: null,
      created_at: undefined,
      updated_at: undefined,
    }
    delete l.created_at
    delete l.updated_at
    // La copia es tuya: no se copia lo que otras personas quieren o llevan
    const mine = items.filter(
      i => i.entry_type === 'common' || i.entry_type === 'task' || !i.owner_id || i.owner_id === me.id,
    )
    await insert('lists', l)
    await insert(
      'items',
      mine.map((i, k) =>
        newItem({
          event_id: eventId,
          list_id: l.id,
          entry_type: i.entry_type,
          name: i.name,
          icon: i.icon,
          category: i.category,
          quantity: i.quantity,
          unit: i.unit,
          notes: i.notes,
          priority: i.priority,
          brand: i.brand,
          brand_alternatives: i.brand_alternatives,
          description: i.description,
          shareable: i.shareable,
          visibility: i.visibility,
          created_by: me.id,
          sort_order: k,
        }),
      ),
    )
    setMenu(false)
    toast('Lista duplicada, con todo pendiente')
    r.push(`/listas/ver/?id=${l.id}`)
  }
  const Opt = ({ I, t, f, red }: { I: typeof Copy; t: string; f: () => void; red?: boolean }) => (
    <button
      type="button"
      onClick={f}
      className={`flex min-h-14 w-full items-center gap-3.5 px-4 text-left font-semibold ${red ? 'text-granate' : ''}`}
    >
      <I size={20} />
      {t}
    </button>
  )
  return (
    <>
      <Header
        back
        title={list.name}
        sub={list.description || undefined}
        actions={
          <>
            <Fav kind="lista" id={list.id} name={list.name} />
            <RoundBtn label="Opciones de la lista" onClick={() => setMenu(true)}>
              <EllipsisVertical size={20} />
            </RoundBtn>
          </>
        }
      />
      <div className="mt-4 px-5 lg:px-0">
        <div className="relative">
          <Photo k={listPhoto(list)} className="h-44 w-full rounded-[22px] lg:h-64" />
          <span className="absolute right-4 -bottom-5 grid size-[68px] place-items-center rounded-[22px] bg-white shadow-suave">
            <Icon3D e={list.icon} size={50} />
          </span>
        </div>
        <div className="mt-7">
          <Stats
            items={[
              { icon: <ListTodo size={20} />, text: `${p.total - p.done} pendientes` },
              { icon: <CircleCheck size={20} />, text: `${p.done} listos` },
              {
                icon: <Users size={20} />,
                text: `${new Set(items.map(i => i.assigned_to).filter(Boolean)).size || 'Sin'} responsables`,
              },
            ]}
          />
        </div>
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1">
            <Progress v={p.total ? p.done / p.total : 0} label="Progreso" />
          </div>
          <span className="text-sm font-bold tabular-nums">{p.total ? Math.round((p.done / p.total) * 100) : 0} %</span>
        </div>
      </div>
      {items.some(i => /\buvas?\b/i.test(i.name)) && (
        <div className="mx-5 mt-4 flex items-center gap-3 rounded-[20px] bg-[#e9f0dc] p-3.5 lg:mx-0">
          <Icon3D e="🍇" size={42} />
          <p className="text-sm leading-snug">
            <b className="block text-[15px]">Necesitáis {grapes(people, event.grape_reserve)} uvas</b>12 por persona ×{' '}
            {people}, más {event.grape_reserve} de reserva. Se cambia en Ajustes.
          </p>
        </div>
      )}
      <div className="mt-5 flex items-center gap-2 px-5 lg:px-0">
        <h2 className="mr-auto text-[19px] font-bold">Productos</h2>
        <RoundBtn
          label="Buscar en la lista"
          aria-pressed={find}
          onClick={() => {
            setFind(!find)
            setQ('')
          }}
        >
          <Search size={18} />
        </RoundBtn>
        <RoundBtn
          label={hide ? 'Mostrar completados' : 'Ocultar completados'}
          aria-pressed={hide}
          onClick={() => setHide(!hide)}
        >
          {hide ? <EyeOff size={18} /> : <Eye size={18} />}
        </RoundBtn>
        <RoundBtn
          label={order ? 'Terminar de ordenar' : 'Ordenar'}
          red={order}
          aria-pressed={order}
          onClick={() => setOrder(!order)}
        >
          <ArrowUpDown size={18} />
        </RoundBtn>
      </div>
      {find && (
        <div className="mt-3 px-5 lg:px-0">
          <input
            autoFocus
            type="search"
            aria-label="Buscar en la lista"
            className="campo"
            placeholder="Buscar en esta lista"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </div>
      )}
      {cats.length > 1 && !order && (
        <div className="sin-barra mt-3 flex gap-2 overflow-x-auto px-5 lg:px-0">
          {[{ key: '', label: 'Todo', icon: '' }, ...cats].map(c => (
            <button
              key={c.key}
              type="button"
              aria-pressed={cat === c.key}
              onClick={() => setCat(c.key)}
              className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${cat === c.key ? 'bg-granate text-white' : 'bg-arena'}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 px-5 lg:px-0">
        {order ? (
          <ul className="tarjeta overflow-hidden">
            {plain.map((i, n) => (
              <ItemRow
                key={i.id}
                item={i}
                onEdit={() => setEdit(i)}
                move={{
                  up: n ? () => move(n, -1) : undefined,
                  down: n < plain.length - 1 ? () => move(n, 1) : undefined,
                }}
              />
            ))}
          </ul>
        ) : (
          <>
            {pending.length > 0 && (
              <ul className="tarjeta overflow-hidden">
                {pending.map(i => (
                  <ItemRow key={i.id} item={i} onEdit={() => setEdit(i)} />
                ))}
              </ul>
            )}
            {done.length > 0 && (
              <>
                <h3 className="mt-5 mb-2 text-sm font-semibold text-gris">Completados ({done.length})</h3>
                <ul className="tarjeta overflow-hidden !bg-white/70">
                  {done.map(i => (
                    <ItemRow key={i.id} item={i} onEdit={() => setEdit(i)} />
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {!items.length && (
          <div className="tarjeta p-8 text-center">
            <Icon3D e={list.icon} size={72} className="mx-auto" />
            <p className="mt-2 text-lg font-bold">Lista vacía</p>
            <p className="text-gris">Escribe el primer producto: el icono se pone solo.</p>
          </div>
        )}
        {items.length > 0 && !seen.length && (
          <p className="py-8 text-center text-gris">
            {hide && !q && !cat ? '¡Todo listo! Los completados están ocultos.' : 'Nada coincide con la búsqueda.'}
          </p>
        )}
      </div>
      <ActionBar label="Faltan" value={`${p.total - p.done} de ${p.total}`}>
        <Btn onClick={() => setAdd(true)}>
          <Plus size={20} />
          Añadir producto
        </Btn>
      </ActionBar>
      <ItemSheet open={add} list={list} onClose={() => setAdd(false)} />
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
      <ListSheet open={form} list={list} onClose={() => setForm(false)} />
      <Sheet open={menu} onClose={() => setMenu(false)} title={list.name}>
        <div className="tarjeta divide-y divide-borde">
          {owner && (
            <Opt
              I={Pencil}
              t="Editar lista"
              f={() => {
                setMenu(false)
                setForm(true)
              }}
            />
          )}
          <Opt I={Copy} t="Duplicar" f={() => void duplicate()} />
          {owner && (
            <Opt
              I={Archive}
              t={list.archived_at ? 'Recuperar del archivo' : 'Archivar'}
              f={() => {
                void update('lists', list.id, { archived_at: list.archived_at ? null : new Date().toISOString() })
                setMenu(false)
                toast(list.archived_at ? 'Lista recuperada' : 'Lista archivada', {
                  undo: () => void update('lists', list.id, { archived_at: list.archived_at }),
                })
                r.push('/listas/')
              }}
            />
          )}
          {owner && !others && (
            <Opt
              I={Trash2}
              t="Eliminar lista"
              red
              f={() => {
                void remove('lists', list.id)
                setMenu(false)
                toast(`«${list.name}» eliminada`, { undo: () => void restore('lists', list.id) })
                r.push('/listas/')
              }}
            />
          )}
          {(!owner || others) && (
            <p className="px-4 py-3 text-sm text-gris">
              {!owner
                ? 'La edita quien la creó. Puedes añadir tus cosas y duplicarla.'
                : 'Tiene cosas de otras personas: se puede archivar, pero no eliminar.'}
            </p>
          )}
        </div>
      </Sheet>
    </>
  )
}
