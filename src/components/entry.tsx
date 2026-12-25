'use client'
import { Hand, Link2, Link2Off } from 'lucide-react'
import { insert, save, update } from '@/lib/db'
import {
  availableOf,
  can,
  coverageOffers,
  ENTRY_DEFAULTS,
  facts,
  fmtAmount,
  isShopping,
  patchState,
  productKey,
  responseOf,
  STATUS_LABEL,
  statusesFor,
  statusLabel,
  unitKey,
  type Offer,
  type Who,
} from '@/lib/entries'
import { pop, audioReady } from '@/lib/sound'
import type { Item, Status } from '@/lib/types'
import { usePlan, useRows, useShared } from './app'
import { Btn } from './ui'

export function useWho(): Who {
  const { me } = usePlan()
  return { id: me.id, admin: me.role === 'owner' }
}
export const useCoverage = () => useShared().coverage
const done = () => {
  if (audioReady()) pop()
  navigator.vibrate?.(12)
}

/** Coberturas: apuntar que algo que se lleva sirve para una petición, y quitarlo. */
export function useCover() {
  const { eventId, me, toast } = usePlan()
  return {
    add: async (o: Offer) => {
      await insert('entry_coverage', {
        id: crypto.randomUUID(),
        event_id: eventId,
        want_id: o.want.id,
        supply_id: o.supply.id,
        quantity: o.quantity,
        confirmed_by: me.id,
      })
      done()
      toast('Cubierto con lo que ya se lleva')
    },
    drop: async (id: string) => {
      await update('entry_coverage', id, { deleted_at: new Date().toISOString() })
      toast('Vuelve a quedar pendiente')
    },
  }
}
export function OfferCard({ offer }: { offer: Offer }) {
  const { nameOf } = usePlan(),
    who = useWho(),
    cover = useCover(),
    { want, supply, members } = offer
  const asked = members.includes(who.id)
  if (!who.admin && supply.owner_id !== who.id && !asked) return null
  const mine = supply.owner_id === who.id,
    others = members.filter(m => m && m !== who.id)
  return (
    <div className="rounded-2xl bg-[#e9f0dc] p-3.5 text-sm">
      <p>
        <b>
          {mine ? 'Tú llevas' : `${nameOf(supply.owner_id)} lleva`} {supply.name}
          {supply.brand && ` ${supply.brand}`}.
        </b>{' '}
        {asked
          ? 'Tú lo has pedido'
          : want.entry_type === 'common'
            ? 'Está en la compra común'
            : others.length
              ? `Lo ha pedido ${others.map(m => nameOf(m)).join(', ')}`
              : 'Está en la compra'}
        . ¿Usarlo para cubrir {fmtAmount(offer.quantity, supply.unit)}?
      </p>
      <Btn full className="mt-2.5" onClick={() => void cover.add(offer)}>
        <Link2 size={17} />
        Sí, cubrir {fmtAmount(offer.quantity, supply.unit)}
      </Btn>
    </div>
  )
}

/** Lo que alguien lleva: su estado, cuánto queda libre y quién lo ha reservado. */
export function BringPanel({ item, listId }: { item: Item; listId?: string }) {
  const { nameOf, toast, eventId } = usePlan(),
    who = useWho(),
    items = useRows('items'),
    responses = useRows('responses'),
    purchases = useRows('purchases'),
    coverage = useCoverage(),
    cover = useCover()
  const mine = can.edit(item, who),
    free = availableOf(item, coverage),
    used = coverage.filter(c => !c.deleted_at && c.supply_id === item.id)
  const offers = coverageOffers(facts(items, { responses, purchases, coverage })).filter(o => o.supply.id === item.id)
  const reserve = async () => {
    const quantity = Math.min(1, free),
      at = new Date().toISOString()
    const found = items.find(
      i =>
        isShopping(i) &&
        i.entry_type === 'product' &&
        productKey(i.name) === productKey(item.name) &&
        !used.some(c => c.want_id === i.id) &&
        (responseOf(i.id, who.id, responses)?.unit ?? i.unit) === item.unit,
    )
    const want: Item = found ?? {
      ...item,
      ...ENTRY_DEFAULTS,
      id: crypto.randomUUID(),
      owner_id: who.id,
      created_by: who.id,
      list_id: listId ?? item.list_id,
      quantity,
      unit: item.unit,
      assigned_to: null,
      completed: false,
      completed_by: null,
      completed_at: null,
      price: null,
      receipt_id: null,
      notes: '',
      sort_order: Date.now(),
      created_at: at,
      updated_at: undefined,
      deleted_at: null,
      version: 1,
    }
    if (!found) {
      delete want.updated_at
      await insert('items', want)
    }
    const before = responseOf(want.id, who.id, responses)
    await save('responses', {
      id: `${want.id}:${who.id}`,
      event_id: eventId,
      item_id: want.id,
      member_id: who.id,
      response: 'quiero',
      quantity: before?.response === 'quiero' ? before.quantity : quantity,
      unit: item.unit,
      brand: '',
      alternatives: '',
      notes: before?.notes ?? '',
    })
    await insert('entry_coverage', {
      id: crypto.randomUUID(),
      event_id: eventId,
      want_id: want.id,
      supply_id: item.id,
      quantity,
      confirmed_by: who.id,
    })
    done()
    toast(`Reservado: ${item.name}. Sigue siendo de ${nameOf(item.owner_id)}`)
  }
  return (
    <section className="space-y-3" aria-label="Estado de lo que se lleva">
      {mine ? (
        <div>
          <span className="mb-2 block text-sm font-semibold">Estado</span>
          <div className="flex flex-wrap gap-2">
            {statusesFor('bring').map(s => (
              <button
                key={s}
                type="button"
                aria-pressed={item.status === s}
                onClick={() => {
                  void update('items', item.id, patchState(item, s as Status, who))
                  done()
                }}
                className={`min-h-11 rounded-full px-3.5 text-sm font-semibold ${item.status === s ? 'bg-granate text-white' : 'bg-white shadow-suave'}`}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm">
          <b>{statusLabel(item)}.</b> Lo lleva {nameOf(item.owner_id)}.
        </p>
      )}
      {item.shareable ? (
        <>
          <p className="text-sm">
            Compartible · quedan <b>{fmtAmount(free, item.unit)}</b> de {fmtAmount(item.quantity, item.unit)}
          </p>
          {used.map(c => {
            const w = items.find(i => i.id === c.want_id),
              forMe = responseOf(c.want_id, who.id, responses)?.response === 'quiero'
            return (
              <div key={c.id} className="flex min-h-12 items-center gap-2 rounded-2xl bg-arena px-3 text-sm">
                <span className="flex-1">
                  {fmtAmount(c.quantity, item.unit)} para{' '}
                  {forMe ? 'ti' : w ? (w.entry_type === 'common' ? 'la compra común' : w.name) : 'alguien'}
                </span>
                {(mine || forMe || w?.owner_id === who.id) && (
                  <button
                    type="button"
                    aria-label="Quitar reserva"
                    className="grid size-11 place-items-center text-granate"
                    onClick={() => void cover.drop(c.id)}
                  >
                    <Link2Off size={17} />
                  </button>
                )}
              </div>
            )
          })}
          {offers.map(o => (
            <OfferCard key={o.want.id} offer={o} />
          ))}
          {item.owner_id !== who.id &&
            free > 0 &&
            ['ud', 'botella', 'paquete', 'lata'].includes(unitKey(item.unit)) && (
              <Btn kind="soft" full onClick={() => void reserve()}>
                <Hand size={18} />
                Reservar para mí
              </Btn>
            )}
        </>
      ) : (
        <p className="text-sm text-gris">De uso personal: no se descuenta de la compra ni se ofrece a nadie.</p>
      )}
    </section>
  )
}
