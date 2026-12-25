'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArchiveRestore, ChevronRight, Plus, ScanLine, Search } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { Avatar, Btn, Empty, Garland, Header, Icon3D, Progress, RoundBtn } from '@/components/ui'
import { Tabs } from '@/components/tabs'
import { ItemSheet, progress } from '@/components/items'
import { ListSheet } from '@/components/lists'
import { update } from '@/lib/db'
import { isBought } from '@/lib/menu'
import { CATEGORIES } from '@/lib/icons'
import type { List } from '@/lib/types'
export default function Lists() {
  const r = useRouter(),
    { me, everyone, toast } = usePlan(),
    all = useRows('lists').sort((a, b) => a.sort_order - b.sort_order),
    items = useRows('items')
  const [create, setCreate] = useState(false),
    [add, setAdd] = useState<List | null>(null),
    [cat, setCat] = useState(''),
    [old, setOld] = useState(false)
  const active = all.filter(l => !l.archived_at),
    lists = active.filter(l => !cat || l.category === cat),
    archived = all.filter(l => l.archived_at)
  const live = new Set(active.map(l => l.id)),
    sum = progress(items.filter(i => live.has(i.list_id)))
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        title="Mis listas"
        sub={
          sum.total ? `${sum.done} de ${sum.total} cosas listas entre todas` : 'Crea una lista y empieza a añadir cosas'
        }
        actions={
          <>
            <RoundBtn label="Buscar" onClick={() => r.push('/buscar/')}>
              <Search size={20} />
            </RoundBtn>
            <RoundBtn label="Nueva lista" red onClick={() => setCreate(true)}>
              <Plus size={22} />
            </RoundBtn>
          </>
        }
      />
      <Tabs />
      <div className="mt-4 grid grid-cols-2 gap-3 px-5 lg:px-0">
        <Link
          href="/tickets/"
          className="pulsar flex min-h-[104px] flex-col justify-between rounded-[22px] bg-granate p-4 text-white shadow-boton"
        >
          <ScanLine size={26} />
          <b>Escanear ticket</b>
        </Link>
        <Link href="/compra/?v=comprado" className="tarjeta pulsar flex min-h-[104px] flex-col justify-between p-4">
          <Icon3D e="🛒" size={38} />
          <span className="leading-tight">
            <b className="block">Todo lo comprado</b>
            <span className="text-[13px] text-gris">{items.filter(isBought).length} productos</span>
          </span>
        </Link>
      </div>
      <div
        className="sin-barra mt-5 flex gap-2 overflow-x-auto px-5 lg:px-0"
        role="group"
        aria-label="Filtrar por categoría"
      >
        {[{ key: '', label: 'Todas' }, ...CATEGORIES.filter(c => active.some(l => l.category === c.key))].map(c => (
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
      <ul className="mt-4 grid grid-cols-1 gap-3 px-5 lg:grid-cols-2 lg:px-0">
        {lists.map(l => {
          const own = items.filter(i => i.list_id === l.id),
            p = progress(own),
            people = [...new Set(own.flatMap(i => [i.owner_id, i.assigned_to]).filter(Boolean))]
              .map(id => everyone.find(m => m.id === id)!)
              .filter(Boolean),
            mine = own.filter(i => i.owner_id === me.id || i.assigned_to === me.id).length,
            kinds = (
              [
                ['want', 'pedido', 'pedidos'],
                ['bring', 'se lleva', 'se llevan'],
                ['common', 'del grupo', 'del grupo'],
                ['task', 'tarea', 'tareas'],
              ] as const
            )
              .map(([k, one, many]) => [own.filter(i => i.entry_type === k).length, one, many] as const)
              .filter(k => k[0])
              .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`)
              .join(' · ')
          return (
            <li key={l.id} className="tarjeta flex items-center gap-1 pr-3">
              <Link href={`/listas/ver/?id=${l.id}`} className="flex min-w-0 flex-1 items-center gap-3.5 p-3.5">
                <span className="grid size-[58px] shrink-0 place-items-center rounded-[18px] bg-marfil">
                  <Icon3D e={l.icon} size={41} />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[16px]">{l.name}</b>
                  <span className="mt-0.5 mb-2 block text-[13px] text-gris">
                    {p.total ? `${p.done} de ${p.total} productos` : 'Vacía'}
                    {p.total > 0 && ` · ${Math.round((p.done / p.total) * 100)} %`}
                  </span>
                  <Progress v={p.total ? p.done / p.total : 0} label={`Progreso de ${l.name}`} />
                  {people.length > 0 && (
                    <span className="mt-2 flex items-center gap-2 text-[12px] text-gris">
                      <span className="flex -space-x-2">
                        {people.slice(0, 4).map(m => (
                          <Avatar key={m.id} a={m.avatar} size={22} name={m.display_name} />
                        ))}
                      </span>
                      {people.length === 1 ? '1 persona' : `${people.length} personas`}
                      {mine > 0 && ` · ${mine} contigo`}
                    </span>
                  )}
                  {kinds && <span className="mt-1 block truncate text-[12px] text-gris">{kinds}</span>}
                </span>
              </Link>
              <button
                type="button"
                aria-label={`Añadir a ${l.name}`}
                onClick={() => setAdd(l)}
                className="pulsar grid size-11 shrink-0 place-items-center rounded-full bg-granate text-white shadow-boton"
              >
                <Plus size={20} strokeWidth={2.6} />
              </button>
            </li>
          )
        })}
      </ul>
      {!lists.length && (
        <div className="mt-2">
          <Empty e="📝" title={cat ? 'No hay listas de esta categoría' : 'Aún no hay listas'}>
            <Btn className="mt-3" onClick={() => setCreate(true)}>
              Crear una lista
            </Btn>
          </Empty>
        </div>
      )}
      {archived.length > 0 && (
        <div className="mt-6 px-5 lg:px-0">
          <button
            type="button"
            aria-expanded={old}
            onClick={() => setOld(!old)}
            className="flex min-h-11 items-center gap-1 text-sm font-semibold text-gris"
          >
            <ChevronRight size={18} className={old ? 'rotate-90' : ''} />
            Archivadas ({archived.length})
          </button>
          {old && (
            <ul className="tarjeta mt-1 divide-y divide-borde px-4">
              {archived.map(l => (
                <li key={l.id} className="flex min-h-14 items-center gap-3">
                  <Icon3D e={l.icon} size={28} />
                  <span className="flex-1 truncate font-medium">{l.name}</span>
                  {(me.role === 'owner' || l.created_by === me.id) && (
                    <button
                      type="button"
                      className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-granate"
                      onClick={() => {
                        void update('lists', l.id, { archived_at: null })
                        toast(`«${l.name}» recuperada`)
                      }}
                    >
                      <ArchiveRestore size={17} />
                      Recuperar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <ListSheet open={create} onClose={() => setCreate(false)} onCreated={l => r.push(`/listas/ver/?id=${l.id}`)} />
      <ItemSheet open={!!add} list={add ?? undefined} onClose={() => setAdd(null)} />
    </>
  )
}
