'use client'
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Plus } from 'lucide-react'
import { useRows } from '@/components/app'
import { ActionBar, Btn, Empty, Header, Icon3D, More, Segmented } from '@/components/ui'
import { ItemRow, ItemSheet, progress, sortItems, useTargetList } from '@/components/items'
import { category } from '@/lib/icons'
import type { Item, List } from '@/lib/types'
const LINK: Record<string, [string, string]> = {
  comida: ['/ideas/', 'Ver recetas e ideas'],
  bebidas: ['/ideas/', 'Ver ideas para la compra'],
  ropa: ['/ideas/?t=looks', 'Ver ideas de looks'],
  musica: ['/ideas/?t=musica', 'La música de la noche'],
  fiesta: ['/juegos/', 'Juegos y retos'],
  viaje: ['/alojamiento/', 'Ficha del alojamiento'],
  apartamento: ['/alojamiento/', 'Ficha del alojamiento'],
  decoracion: ['/fotos/', 'Retos de fotos'],
}
export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  )
}
function View() {
  const c = category(useSearchParams().get('c') ?? 'comida'),
    lists = useRows('lists'),
    target = useTargetList()
  const live = new Map(lists.filter(l => !l.archived_at).map(l => [l.id, l])),
    items = useRows('items')
      .filter(i => i.category === c.key && live.has(i.list_id))
      .sort(sortItems),
    p = progress(items)
  const [edit, setEdit] = useState<Item | null>(null),
    [add, setAdd] = useState<List | null>(null),
    [f, setF] = useState<'pendientes' | 'todo'>('pendientes')
  const seen = items.filter(i => f === 'todo' || !i.completed),
    link = LINK[c.key]
  return (
    <>
      <Header
        back
        title={c.label}
        sub={`${p.done} de ${p.total} listos, reunidos de todas las listas`}
        actions={<Icon3D e={c.icon} size={52} />}
      />
      <div className="mt-5 px-5 lg:max-w-md lg:px-0">
        <Segmented
          label="Mostrar"
          value={f}
          onChange={setF}
          options={[
            ['pendientes', 'Pendientes'],
            ['todo', 'Todo'],
          ]}
        />
      </div>
      {link && (
        <div className="mt-2 px-5 lg:px-0">
          <More href={link[0]}>{link[1]}</More>
        </div>
      )}
      <div className="mt-3 px-5 lg:px-0">
        {seen.length ? (
          <ul className="tarjeta overflow-hidden">
            {seen.map(i => (
              <ItemRow key={i.id} item={i} onEdit={() => setEdit(i)} />
            ))}
          </ul>
        ) : (
          <Empty e={c.icon} title={items.length ? '¡Todo listo por aquí!' : 'Nada todavía'}>
            {items.length ? '' : 'Añade el primer producto de esta categoría.'}
          </Empty>
        )}
        <p className="mt-4 text-sm text-gris">
          {[...new Set(items.map(i => i.list_id))]
            .map(id => live.get(id)!)
            .map((l, n) => (
              <span key={l.id}>
                {n > 0 && ' · '}
                <Link className="font-semibold text-granate" href={`/listas/ver/?id=${l.id}`}>
                  {l.name}
                </Link>
              </span>
            ))}
        </p>
      </div>
      <ActionBar label="Faltan" value={p.total - p.done}>
        <Btn onClick={async () => setAdd(await target(c.key))}>
          <Plus size={20} />
          Añadir
        </Btn>
      </ActionBar>
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
      <ItemSheet open={!!add} list={add ?? undefined} onClose={() => setAdd(null)} />
    </>
  )
}
