'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, RotateCcw } from 'lucide-react'
import { usePlan, useShared } from '@/components/app'
import { OfferCard } from '@/components/entry'
import { AddFab, ItemRow, ItemSheet, sortItems } from '@/components/items'
import { PasswordReminder } from '@/components/security'
import { JOINED, useFacts } from '@/components/shop'
import { Tabs } from '@/components/tabs'
import { Btn, Garland, Header, Icon3D, Progress, Segmented } from '@/components/ui'
import { restore, rows } from '@/lib/db'
import { coverageOffers, fmtAmount, historyOf, isShop, responseOf, summary } from '@/lib/entries'
import { ago, fmtShort } from '@/lib/time'
import type { EntryType, Item } from '@/lib/types'

export default function Mine() {
  const { me, event, eventId, nameOf, toast } = usePlan(),
    facts = useFacts(),
    { purchaseMembers } = useShared(),
    items = facts.items
  const [tab, setTab] = useState<'quiero' | 'llevo' | 'compras'>('quiero'),
    [edit, setEdit] = useState<Item | null>(null),
    [add, setAdd] = useState<EntryType | null>(null)
  const s = summary(me.id, facts),
    own = items.filter(i => i.owner_id === me.id).sort(sortItems)
  const deleted =
    useLiveQuery(
      () =>
        rows('items')
          .where('event_id')
          .equals(eventId)
          .filter(
            i => !!i.deleted_at && Date.now() - new Date(i.deleted_at).getTime() < (event.trash_days ?? 30) * 864e5,
          )
          .toArray(),
      [eventId, event.trash_days],
    ) ?? []
  const trashed = deleted.filter(i => i.owner_id === me.id)
  // Retirado por otra persona después de que tú te apuntaras: hay que saberlo
  const closed = deleted.filter(
    i =>
      i.owner_id !== me.id &&
      (responseOf(i.id, me.id, facts.responses)?.response === 'quiero' ||
        purchaseMembers.some(p => p.item_id === i.id && p.member_id === me.id && p.status !== 'no_participa') ||
        facts.purchases.some(p => p.item_id === i.id && p.member_id === me.id)),
  )
  const offers = coverageOffers(facts).filter(o => o.supply.owner_id === me.id || o.members.includes(me.id))
  const history = historyOf(me.id, facts)
  const wanted = items
    .filter(i => i.entry_type === 'product' && responseOf(i.id, me.id, facts.responses)?.response === 'quiero')
    .sort(sortItems)
  const joined = items
    .filter(i => i.entry_type === 'common' && purchaseMembers.some(p => p.item_id === i.id && p.member_id === me.id))
    .sort(sortItems)
  const block = (title: string, list: Item[], empty?: string) =>
    list.length || empty ? (
      <section className="mt-5 px-5 lg:px-0" aria-label={title}>
        <h2 className="mb-2 font-bold">
          {title}
          {list.length > 0 && <span className="ml-2 font-medium text-gris">{list.length}</span>}
        </h2>
        {list.length ? (
          <ul className="tarjeta overflow-hidden">
            {list.map(i => (
              <ItemRow key={i.id} item={i} onEdit={() => setEdit(i)} />
            ))}
          </ul>
        ) : (
          <p className="tarjeta p-4 text-sm text-gris">{empty}</p>
        )}
      </section>
    ) : null
  const plural = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        title="Mi actividad"
        sub={
          s.total
            ? `Tienes ${plural(s.pending, 'cosa pendiente', 'cosas pendientes')} y llevas ${plural(s.brings, 'objeto', 'objetos')}.`
            : 'Apunta lo que quieres y lo que vas a llevar.'
        }
      />
      <Tabs />
      <PasswordReminder />
      {s.total > 0 && (
        <div className="mx-5 mt-4 flex items-center gap-3 lg:mx-0">
          <div className="flex-1">
            <Progress v={s.done / s.total} label="Mi preparación" />
          </div>
          <span className="text-sm font-bold">
            {s.done} de {s.total}
          </span>
        </div>
      )}
      <div className="mt-4 px-5 lg:max-w-lg lg:px-0">
        <Segmented
          label="Qué ver"
          value={tab}
          onChange={setTab}
          options={[
            ['quiero', 'Lo que quiero'],
            ['llevo', 'Lo que llevo'],
            ['compras', 'Mis compras'],
          ]}
        />
      </div>
      {closed.length > 0 && (
        <section className="mt-4 px-5 lg:px-0" aria-label="Retirados">
          <h2 className="mb-2 font-bold">Retirados del plan</h2>
          <ul className="tarjeta divide-y divide-borde/70">
            {closed.map(i => (
              <li key={i.id} className="flex min-h-14 items-center gap-3 px-3.5">
                <Icon3D e={i.icon} size={26} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{i.name}</b>
                  <span className="text-[12px] text-gris">
                    Lo retiró {nameOf(i.deleted_by ?? i.owner_id)} {ago(i.deleted_at!)}. Ya no cuenta.
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {offers.length > 0 && (
        <div className="mt-4 space-y-2 px-5 lg:px-0">
          {offers.map(o => (
            <OfferCard key={o.want.id + o.supply.id} offer={o} />
          ))}
        </div>
      )}
      {tab !== 'compras' && (
        <div className="mt-4 flex gap-2 px-5 lg:max-w-md lg:px-0">
          {tab === 'quiero' ? (
            <>
              <Btn full onClick={() => setAdd('product')}>
                <Plus size={18} />
                Quiero algo
              </Btn>
              <Btn kind="soft" full onClick={() => setAdd('task')}>
                <Plus size={18} />
                Tarea
              </Btn>
            </>
          ) : (
            <Btn full onClick={() => setAdd('bring')}>
              <Plus size={18} />
              Voy a llevar algo
            </Btn>
          )}
        </div>
      )}
      {tab === 'quiero' ? (
        <>
          {block('Quiero o necesito', wanted, 'Todavía no has pedido nada. Mira el catálogo o añade algo.')}
          {block(
            'He añadido al catálogo',
            own.filter(i => i.entry_type === 'product' && !wanted.includes(i)),
          )}
          {joined.length > 0 && (
            <section className="mt-5 px-5 lg:px-0" aria-label="Compras en común">
              <h2 className="mb-2 font-bold">
                Compras en común<span className="ml-2 font-medium text-gris">{joined.length}</span>
              </h2>
              <ul className="tarjeta divide-y divide-borde/70">
                {joined.map(i => {
                  const p = purchaseMembers.find(p => p.item_id === i.id && p.member_id === me.id)!
                  return (
                    <li key={i.id}>
                      <button
                        type="button"
                        onClick={() => setEdit(i)}
                        className="flex min-h-[68px] w-full items-center gap-3 px-3.5 text-left"
                      >
                        <Icon3D e={i.icon} size={31} />
                        <span className="min-w-0 flex-1">
                          <b className="block truncate">{i.name}</b>
                          <span className="text-[13px] text-gris">{fmtAmount(i.quantity, i.unit)}</span>
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${p.status === 'confirmado' ? 'bg-[#e9f0dc] text-pino' : p.status === 'invitado' ? 'bg-[#f6ead2]' : 'bg-arena text-gris'}`}
                        >
                          {JOINED[p.status]}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          {block(
            'Mis tareas',
            items
              .filter(i => i.entry_type === 'task' && (i.owner_id === me.id || i.assigned_to === me.id))
              .sort(sortItems),
          )}
        </>
      ) : tab === 'llevo' ? (
        <>
          {block(
            'Se puede compartir',
            own.filter(i => i.entry_type === 'bring' && i.shareable),
          )}
          {block(
            'De uso personal',
            own.filter(i => i.entry_type === 'bring' && !i.shareable),
          )}
          {!own.some(i => i.entry_type === 'bring') && (
            <div className="tarjeta mx-5 mt-5 flex items-center gap-4 p-4 lg:mx-0">
              <Icon3D e="🎒" size={48} />
              <p className="text-sm text-gris">
                Apunta lo que vas a llevar: el altavoz, una botella, el cargador… Tú decides si se puede compartir.
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          {block(
            'Pendiente de compra',
            items.filter(i => isShop(i) && i.assigned_to === me.id && !i.completed).sort(sortItems),
            'No tienes nada pendiente de comprar.',
          )}
          <section className="mt-5 px-5 lg:px-0" aria-label="He comprado">
            <h2 className="mb-2 font-bold">
              He comprado
              {history.records.length > 0 && (
                <span className="ml-2 font-medium text-gris">{history.records.length}</span>
              )}
            </h2>
            {history.records.length ? (
              <ul className="tarjeta divide-y divide-borde/70">
                {history.records.map(r => (
                  <li key={r.purchase.id} data-testid="mi-compra">
                    <button
                      type="button"
                      onClick={() => setEdit(r.item)}
                      className="flex min-h-[68px] w-full items-center gap-3 px-3.5 text-left"
                    >
                      <Icon3D e={r.item.icon} size={31} />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate">{r.item.name}</b>
                        <span className="block text-[13px] text-gris">
                          {fmtAmount(r.purchase.quantity, r.purchase.unit)} · {fmtShort(r.purchase.bought_at)}
                          {r.purchase.price != null &&
                            ` · ${r.purchase.price.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}`}
                        </span>
                      </span>
                      <span className="rounded-full bg-arena px-2.5 py-1 text-[12px] font-semibold">{r.state}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tarjeta p-4 text-sm text-gris">Aún no has apuntado ninguna compra.</p>
            )}
          </section>
        </>
      )}
      {trashed.length > 0 && (
        <section className="mt-6 px-5 lg:px-0">
          <h2 className="mb-2 text-sm font-semibold text-gris">Eliminado hace poco</h2>
          <ul className="tarjeta divide-y divide-borde/70">
            {trashed.map(i => (
              <li key={i.id} className="flex min-h-14 items-center gap-3 px-3.5">
                <Icon3D e={i.icon} size={26} />
                <span className="min-w-0 flex-1 truncate">
                  {i.name}
                  <span className="block text-[12px] text-gris">{ago(i.deleted_at!)}</span>
                </span>
                <button
                  type="button"
                  className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-granate"
                  onClick={() => {
                    void restore('items', i.id)
                    toast(`${i.name} recuperado`)
                  }}
                >
                  <RotateCcw size={15} />
                  Recuperar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {tab === 'quiero' && (
        <div className="mt-5 px-5 text-center lg:px-0">
          <Link href="/catalogo/" className="inline-flex min-h-11 items-center text-sm font-semibold text-granate">
            Ver el catálogo del grupo
          </Link>
        </div>
      )}
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
      <ItemSheet open={!!add} type={add ?? undefined} onClose={() => setAdd(null)} />
      <AddFab />
    </>
  )
}
