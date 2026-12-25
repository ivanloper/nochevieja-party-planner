'use client'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { usePlan } from '@/components/app'
import { useFacts } from '@/components/shop'
import { ItemRow, ItemSheet, sortItems } from '@/components/items'
import { Avatar, Empty, Header, Progress } from '@/components/ui'
import { isShop, responseOf, summary } from '@/lib/entries'
import type { Item } from '@/lib/types'

export default function Page() {
  return (
    <Suspense>
      <Profile />
    </Suspense>
  )
}
function Profile() {
  const id = useSearchParams().get('id'),
    { members, me } = usePlan(),
    facts = useFacts(),
    items = facts.items,
    [edit, setEdit] = useState<Item | null>(null)
  const m = members.find(x => x.id === id)
  if (!m)
    return (
      <>
        <Header back="/participantes/" title="Participante" />
        <div className="mt-6">
          <Empty e="🧑‍🤝‍🧑" title="Ya no está en el plan" />
        </div>
      </>
    )
  const s = summary(m.id, facts),
    own = items.filter(i => i.owner_id === m.id).sort(sortItems)
  const block = (title: string, list: Item[]) =>
    list.length ? (
      <section className="mt-5 px-5 lg:px-0">
        <h2 className="mb-2 font-bold">
          {title}
          <span className="ml-2 font-medium text-gris">{list.length}</span>
        </h2>
        <ul className="tarjeta overflow-hidden">
          {list.map(i => (
            <ItemRow key={i.id} item={i} onEdit={() => setEdit(i)} />
          ))}
        </ul>
      </section>
    ) : null
  return (
    <>
      <Header
        back="/participantes/"
        title={m.display_name}
        sub={`${me.role === 'owner' && m.username ? `@${m.username}. ` : ''}${m.display_name} tiene ${s.pending} ${s.pending === 1 ? 'cosa pendiente' : 'cosas pendientes'} y lleva ${s.brings} ${s.brings === 1 ? 'objeto' : 'objetos'}.`}
        actions={<Avatar a={m.avatar} size={56} />}
      />
      <p className="mx-5 mt-2 text-sm text-gris lg:mx-0">
        {m.diet === 'vegetariano' ? 'Vegetariano' : 'Omnívoro'}
        {m.allergies && ` · Alergias: ${m.allergies}`}
      </p>
      {s.total > 0 && (
        <div className="mx-5 mt-4 flex items-center gap-3 lg:mx-0">
          <div className="flex-1">
            <Progress v={s.done / s.total} label="Preparación" />
          </div>
          <span className="text-sm font-bold">
            {s.done} de {s.total}
          </span>
        </div>
      )}
      {block(
        'Quiere o necesita',
        items
          .filter(i => i.entry_type === 'product' && responseOf(i.id, m.id, facts.responses)?.response === 'quiero')
          .sort(sortItems),
      )}
      {block(
        'Tiene que comprar',
        items.filter(i => i.assigned_to === m.id && !i.completed && isShop(i)).sort(sortItems),
      )}
      {block(
        'Lleva y se puede compartir',
        own.filter(i => i.entry_type === 'bring' && i.shareable),
      )}
      {block(
        'Lleva para su uso',
        own.filter(i => i.entry_type === 'bring' && !i.shareable),
      )}
      {block(
        'Tareas',
        own.filter(i => i.entry_type === 'task'),
      )}
      {block(
        'Ha añadido al catálogo',
        own.filter(i => i.entry_type === 'product'),
      )}
      {block(
        'Ha propuesto en común',
        own.filter(i => i.entry_type === 'common'),
      )}
      {!own.length && (
        <div className="mt-6">
          <Empty e="📝" title="Todavía no ha apuntado nada" />
        </div>
      )}
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
    </>
  )
}
