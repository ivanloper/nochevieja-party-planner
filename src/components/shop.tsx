'use client'
// Catálogo, compra común y compras: cada persona responde por sí misma y cada compra deja su propio registro.
import { useEffect, useMemo, useState } from 'react'
import { Check, Hand, PackageCheck, Search, Undo2, UserPlus, X } from 'lucide-react'
import { insert, remove, save, update } from '@/lib/db'
import {
  can,
  coverageOffers,
  fmtAmount,
  needsOf,
  responseOf,
  responsesOf,
  shareOf,
  statusLabel,
  unitKey,
  type Facts,
} from '@/lib/entries'
import { pop, audioReady } from '@/lib/sound'
import { fmtShort } from '@/lib/time'
import type { Item, PurchaseMember, Response } from '@/lib/types'
import { usePlan, useShared } from './app'
import { OfferCard, useCover, useWho } from './entry'
import { Avatar, Btn, Field, Note, Segmented, Sheet } from './ui'

export const done = () => {
  if (audioReady()) pop()
  navigator.vibrate?.(12)
}
export const UNITS = ['ud', 'botella', 'lata', 'paquete', 'bolsa', 'g', 'kg', 'l', 'ml']
export const num = (s: string) => Math.max(0, Number(String(s).replace(',', '.')) || 0)
export const dec = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
export const UnitList = () => (
  <datalist id="unidades">
    {UNITS.map(u => (
      <option key={u} value={u} />
    ))}
  </datalist>
)

/** Todo lo que hace falta para saber cómo va la compra. */
export function useFacts(): Facts {
  const { items, responses, purchases, coverage } = useShared()
  return useMemo(() => ({ items, responses, purchases, coverage }), [items, responses, purchases, coverage])
}

/** Mi respuesta a un producto. Una por persona y producto: se guarda siempre sobre la misma. */
export function useReply() {
  const { eventId, me } = usePlan(),
    { responses } = useShared()
  return async (item: Item, response: Response['response'], o: Partial<Response> = {}) => {
    const cur = responseOf(item.id, me.id, responses)
    await save('responses', {
      id: `${item.id}:${me.id}`,
      event_id: eventId,
      item_id: item.id,
      member_id: me.id,
      quantity: cur?.quantity ?? 1,
      unit: cur?.unit ?? item.unit,
      brand: cur?.brand ?? '',
      alternatives: cur?.alternatives ?? '',
      notes: cur?.notes ?? '',
      ...o,
      response,
    })
  }
}

export type BuyInput = {
  quantity: number
  unit: string
  brand?: string
  price?: number | null
  notes?: string
  surplus?: boolean
  receipt_id?: string | null
}
/** Cada compra es un registro propio: producto, quién, cuánto, cuándo y, si se sabe, el precio. */
export function useBuy() {
  const { eventId, me } = usePlan()
  return async (item: Item, o: BuyInput) => {
    await insert('purchases', {
      id: crypto.randomUUID(),
      event_id: eventId,
      item_id: item.id,
      member_id: me.id,
      quantity: o.quantity,
      unit: o.unit,
      brand: o.brand ?? '',
      price: o.price ?? null,
      notes: o.notes ?? '',
      surplus: o.surplus ?? false,
      receipt_id: o.receipt_id ?? null,
      bought_at: new Date().toISOString(),
      delivered_at: null,
    })
  }
}
/** Compra de golpe todo lo que falta de un producto, unidad por unidad. */
export function useBuyAll() {
  const facts = useFacts(),
    buy = useBuy()
  return async (item: Item, unit?: string) => {
    for (const n of needsOf(item, facts))
      if (n.pending > 0 && (!unit || n.unit === unit)) await buy(item, { quantity: n.pending, unit: n.unit })
  }
}

const Figures = ({ list }: { list: [string, string][] }) => (
  <dl className="tarjeta grid grid-cols-4 divide-x divide-borde/70 py-2.5 text-center">
    {list.map(([k, v]) => (
      <div key={k} className="px-1">
        <dt className="text-[11px] text-gris">{k}</dt>
        <dd className="text-sm font-bold">{v}</dd>
      </div>
    ))}
  </dl>
)
const amount = (q: number, unit: string) => fmtAmount(q, unit)

/** Lo que dice cada persona de un producto del catálogo. Solo puedes cambiar lo tuyo. */
export function ResponsePanel({ item }: { item: Item }) {
  const { me, members, nameOf, toast } = usePlan(),
    { responses } = useShared(),
    reply = useReply()
  const all = responsesOf(item.id, responses),
    mine = all.find(r => r.member_id === me.id)
  const [f, setF] = useState({ quantity: '1', unit: '', brand: '', alternatives: '', notes: '' })
  useEffect(() => {
    setF({
      quantity: dec(mine?.quantity ?? 1),
      unit: mine?.unit ?? item.unit,
      brand: mine?.brand ?? '',
      alternatives: mine?.alternatives ?? '',
      notes: mine?.notes ?? '',
    })
  }, [item.id, mine?.quantity, mine?.unit, mine?.brand, mine?.alternatives, mine?.notes]) // eslint-disable-line
  const state = mine?.response ?? 'nada'
  const values = () => ({
    quantity: num(f.quantity) || 1,
    unit: f.unit.trim(),
    brand: f.brand.trim(),
    alternatives: f.alternatives.trim(),
    notes: f.notes.trim(),
  })
  const choose = async (v: 'nada' | 'quiero' | 'paso') => {
    if (v === 'nada') {
      if (mine) await remove('responses', mine.id)
      return
    }
    await reply(item, v, values())
    done()
  }
  const others = all.filter(r => r.member_id !== me.id),
    silent = members.length - all.length
  return (
    <section className="space-y-3" aria-label="Mi respuesta">
      <h3 className="font-bold">Mi respuesta</h3>
      <Segmented
        label="Mi respuesta"
        value={state}
        onChange={v => void choose(v)}
        options={[
          ['nada', 'Sin responder'],
          ['quiero', 'Lo quiero'],
          ['paso', 'Paso'],
        ]}
      />
      {state === 'quiero' && (
        <div className="tarjeta space-y-3 p-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mi cantidad">
              <input
                className="campo"
                inputMode="decimal"
                value={f.quantity}
                onChange={e => setF({ ...f, quantity: e.target.value.replace(/[^\d.,]/g, '') })}
              />
            </Field>
            <Field label="Mi unidad">
              <input
                className="campo"
                list="unidades"
                maxLength={20}
                value={f.unit}
                placeholder="ud, lata…"
                onChange={e => setF({ ...f, unit: e.target.value })}
              />
              <UnitList />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Marca preferida">
              <input
                className="campo"
                maxLength={60}
                value={f.brand}
                onChange={e => setF({ ...f, brand: e.target.value })}
              />
            </Field>
            <Field label="También me vale">
              <input
                className="campo"
                maxLength={200}
                value={f.alternatives}
                onChange={e => setF({ ...f, alternatives: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Mis notas">
            <input
              className="campo"
              maxLength={500}
              value={f.notes}
              onChange={e => setF({ ...f, notes: e.target.value })}
            />
          </Field>
          <Btn
            full
            kind="soft"
            onClick={async () => {
              await reply(item, 'quiero', values())
              toast('Respuesta guardada')
            }}
          >
            <Check size={18} />
            Guardar mi respuesta
          </Btn>
        </div>
      )}
      {all.length > 0 && (
        <ul className="tarjeta divide-y divide-borde/70 px-3.5 text-sm" aria-label="Respuestas del grupo">
          {[...(mine ? [mine] : []), ...others].map(r => (
            <li key={r.id} data-testid="respuesta" className="flex min-h-12 items-center gap-2.5 py-1.5">
              <Avatar a={members.find(m => m.id === r.member_id)?.avatar} size={28} />
              <span className="min-w-0 flex-1">
                <b>{r.member_id === me.id ? 'Tú' : nameOf(r.member_id)}</b>
                {r.response === 'quiero' ? ` · ${amount(r.quantity, r.unit)}${r.brand ? ` ${r.brand}` : ''}` : ''}
                {r.notes && <span className="block truncate text-[12px] text-gris">{r.notes}</span>}
              </span>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${r.response === 'quiero' ? 'bg-[#e9f0dc] text-pino' : 'bg-arena'}`}
              >
                {r.response === 'quiero' ? 'Lo quiere' : 'Paso'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {silent > 0 && (
        <p className="text-[13px] text-gris">
          {silent} {silent === 1 ? 'persona sin responder' : 'personas sin responder'}.
        </p>
      )}
    </section>
  )
}

/** La compra de un producto: cuánto hay, quién se encarga, qué se ha comprado y qué falta. */
export function ShoppingPanel({ item }: { item: Item }) {
  const { members, nameOf, toast } = usePlan(),
    who = useWho(),
    facts = useFacts(),
    cover = useCover(),
    buy = useBuy()
  const needs = needsOf(item, facts),
    records = facts.purchases.filter(p => p.item_id === item.id).sort((a, b) => a.bought_at.localeCompare(b.bought_at))
  const supplies = facts.coverage.filter(c => c.want_id === item.id),
    offers = coverageOffers(facts).filter(o => o.want.id === item.id)
  const [buying, setBuying] = useState(false),
    [f, setF] = useState({ quantity: '', unit: '', brand: '', price: '', notes: '', surplus: false })
  const first = needs.find(n => n.pending > 0) ?? needs[0]
  useEffect(() => {
    setBuying(false)
  }, [item.id])
  const open = () => {
    setF({
      quantity: dec(first.pending || 1),
      unit: first.unit,
      brand: item.brand,
      price: '',
      notes: '',
      surplus: first.pending <= 0,
    })
    setBuying(true)
  }
  const set = (patch: Partial<Item>) => update('items', item.id, patch)
  const unit = unitKey(f.unit),
    left = needs.find(n => n.unit === unit)?.pending ?? 0,
    over = buying && num(f.quantity) > left
  const saveBuy = async () => {
    await buy(item, {
      quantity: num(f.quantity),
      unit,
      brand: f.brand.trim(),
      price: f.price.trim() ? num(f.price) : null,
      notes: f.notes.trim(),
      surplus: over && f.surplus,
    })
    done()
    setBuying(false)
    toast(`${item.name}: compra apuntada`)
  }
  const buyers = [...new Set(records.map(p => nameOf(p.member_id)))]
  return (
    <section className="space-y-3" aria-label="Estado de la compra">
      {needs.map(n => (
        <Figures
          key={n.unit}
          list={[
            ['Pedido', amount(n.requested, n.unit)],
            ['Cubierto', amount(n.covered, n.unit)],
            ['Comprado', amount(n.bought, n.unit)],
            ['Falta', amount(n.pending, n.unit)],
          ]}
        />
      ))}
      <p className="text-sm">
        <b>{statusLabel(item)}.</b>{' '}
        {item.assigned_to
          ? item.assigned_to === who.id
            ? 'Te encargas tú.'
            : `Se encarga ${nameOf(item.assigned_to)}.`
          : records.length
            ? ''
            : 'Nadie se encarga todavía.'}
      </p>
      <p className="text-[13px] text-gris">
        {item.created_by ? `Producto creado por ${nameOf(item.created_by)}.` : 'Producto de la lista común.'}
        {buyers.length > 0 && ` Comprado por ${buyers.join(', ')}.`}
      </p>
      {supplies.map(c => {
        const s = facts.items.find(i => i.id === c.supply_id)
        return (
          <div key={c.id} className="flex min-h-12 items-center gap-2 rounded-2xl bg-[#e9f0dc] px-3 text-sm">
            <PackageCheck size={18} className="text-pino" />
            <span className="flex-1">
              {amount(c.quantity, s?.unit ?? item.unit)} de lo que lleva {nameOf(s?.owner_id)}
            </span>
            {(who.admin || item.owner_id === who.id || s?.owner_id === who.id) && (
              <button
                type="button"
                className="min-h-11 font-semibold text-granate"
                onClick={() => void cover.drop(c.id)}
              >
                Quitar
              </button>
            )}
          </div>
        )
      })}
      {offers.map(o => (
        <OfferCard key={o.supply.id} offer={o} />
      ))}
      {records.length > 0 && (
        <ul className="tarjeta divide-y divide-borde/70 px-3.5 text-sm" aria-label="Compras apuntadas">
          {records.map(p => (
            <li key={p.id} data-testid="compra" className="py-2">
              <p>
                <b>{p.member_id === who.id ? 'Tú' : nameOf(p.member_id)}</b> · {amount(p.quantity, p.unit)}
                {p.brand && ` ${p.brand}`}
                {p.price != null && ` · ${p.price.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}`}
                {p.surplus && (
                  <span className="ml-1.5 rounded-full bg-[#f6ead2] px-2 py-0.5 text-[11px] font-semibold">
                    Excedente
                  </span>
                )}
              </p>
              <p className="text-[12px] text-gris">
                {fmtShort(p.bought_at)}
                {p.delivered_at && ' · Entregado en el apartamento'}
                {p.notes && ` · ${p.notes}`}
              </p>
              {(who.admin || p.member_id === who.id) && (
                <div className="flex gap-4">
                  {!p.delivered_at && (
                    <button
                      type="button"
                      className="min-h-11 font-semibold text-granate"
                      onClick={() => void update('purchases', p.id, { delivered_at: new Date().toISOString() })}
                    >
                      Ya está en su sitio
                    </button>
                  )}
                  <button
                    type="button"
                    className="flex min-h-11 items-center gap-1.5 font-semibold text-granate"
                    onClick={async () => {
                      await remove('purchases', p.id)
                      toast('Compra anulada')
                    }}
                  >
                    <Undo2 size={15} />
                    Deshacer la compra
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {can.take(item, who) && (
          <Btn
            onClick={() => {
              void set({ assigned_to: who.id, status: 'asignado' })
              done()
            }}
          >
            <Hand size={18} />
            Me encargo de comprarlo
          </Btn>
        )}
        {can.release(item, who) && !item.completed && (
          <Btn kind="soft" onClick={() => void set({ assigned_to: null, status: 'pendiente' })}>
            <X size={17} />
            Ya no me encargo
          </Btn>
        )}
        {can.state(item, who) && !buying && (
          <Btn kind="white" onClick={open}>
            <Check size={18} />
            He comprado
          </Btn>
        )}
      </div>
      {buying && (
        <div className="tarjeta space-y-3 p-3.5">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Cuánto">
              <input
                className="campo"
                inputMode="decimal"
                value={f.quantity}
                onChange={e => setF({ ...f, quantity: e.target.value.replace(/[^\d.,]/g, '') })}
              />
            </Field>
            <Field label="De qué">
              <input
                className="campo"
                list="unidades"
                maxLength={20}
                value={f.unit}
                onChange={e => setF({ ...f, unit: e.target.value })}
              />
              <UnitList />
            </Field>
            <Field label="Marca">
              <input
                className="campo"
                maxLength={60}
                value={f.brand}
                onChange={e => setF({ ...f, brand: e.target.value })}
              />
            </Field>
            <Field label="Precio (€)">
              <input
                className="campo"
                inputMode="decimal"
                value={f.price}
                placeholder="0,00"
                onChange={e => setF({ ...f, price: e.target.value.replace(/[^\d.,]/g, '') })}
              />
            </Field>
          </div>
          <Field label="Notas de la compra">
            <input
              className="campo"
              maxLength={500}
              value={f.notes}
              onChange={e => setF({ ...f, notes: e.target.value })}
            />
          </Field>
          {item.brand && f.brand.trim() && f.brand.trim().toLowerCase() !== item.brand.toLowerCase() && (
            <Note>
              Se pidió {item.brand}
              {item.brand_alternatives && ` (también vale: ${item.brand_alternatives})`}. Quedará apuntada la
              sustitución.
            </Note>
          )}
          {over && (
            <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-[#f6ead2] px-4 py-2 text-sm">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-granate"
                checked={f.surplus}
                onChange={e => setF({ ...f, surplus: e.target.checked })}
              />
              Es más de lo que falta ({amount(left, unit)}). Apuntarlo como excedente.
            </label>
          )}
          <Btn full disabled={!num(f.quantity) || (over && !f.surplus)} onClick={() => void saveBuy()}>
            Guardar compra
          </Btn>
        </div>
      )}
      {item.assigned_to === who.id && !item.completed && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <span className="font-semibold">Pasar a</span>
          <select
            className="campo !min-h-11 !w-auto !py-1"
            value=""
            onChange={e => {
              if (e.target.value) void set({ assigned_to: e.target.value })
            }}
          >
            <option value="">elegir…</option>
            {members
              .filter(m => m.id !== who.id)
              .map(m => (
                <option key={m.id} value={m.id}>
                  {m.display_name}
                </option>
              ))}
          </select>
        </label>
      )}
    </section>
  )
}

export const JOINED: Record<PurchaseMember['status'], string> = {
  invitado: 'Invitado',
  confirmado: 'Confirmado',
  no_participa: 'No participa',
}
/** Elegir quién participa en una compra común. */
export function ParticipantPicker({ value, onChange }: { value: Set<string>; onChange: (v: Set<string>) => void }) {
  const { members, me } = usePlan(),
    [q, setQ] = useState('')
  const plain = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  const shown = members.filter(m => plain(m.display_name + ' ' + (m.username ?? '')).includes(plain(q)))
  const flip = (id: string) => {
    const next = new Set(value)
    if (!next.delete(id)) next.add(id)
    onChange(next)
  }
  return (
    <div role="group" aria-label="Participantes">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">¿Quién participa?</span>
        <span className="text-sm font-bold text-granate" aria-live="polite">
          {value.size} de {members.length}
        </span>
      </div>
      <label className="relative block">
        <Search size={17} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-gris" aria-hidden />
        <input
          className="campo !pl-10"
          aria-label="Buscar participante"
          placeholder="Buscar"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </label>
      <div className="my-1 flex gap-4">
        <button
          type="button"
          className="min-h-11 text-sm font-semibold text-granate"
          onClick={() => onChange(new Set(members.map(m => m.id)))}
        >
          Seleccionar todos
        </button>
        <button type="button" className="min-h-11 text-sm font-semibold text-gris" onClick={() => onChange(new Set())}>
          Limpiar
        </button>
      </div>
      <ul className="tarjeta max-h-64 divide-y divide-borde/70 overflow-y-auto">
        {shown.map(m => (
          <li key={m.id}>
            <label className="flex min-h-14 items-center gap-3 px-3.5">
              <Avatar a={m.avatar} size={32} />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {m.display_name}
                {m.id === me.id && ' (tú)'}
              </span>
              <input
                type="checkbox"
                className="size-6 accent-granate"
                checked={value.has(m.id)}
                onChange={() => flip(m.id)}
                aria-label={m.display_name}
              />
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Avatares de quienes participan: tres y «+N». */
export function Faces({ rows: list }: { rows: PurchaseMember[] }) {
  const { everyone } = usePlan(),
    inside = list.filter(p => p.status !== 'no_participa')
  return (
    <span className="flex items-center">
      <span className="flex -space-x-2">
        {inside.slice(0, 3).map(p => {
          const m = everyone.find(x => x.id === p.member_id)
          return <Avatar key={p.id} a={m?.avatar} size={28} name={m?.display_name} />
        })}
      </span>
      {inside.length > 3 && <span className="ml-1.5 text-[13px] font-bold">+{inside.length - 3}</span>}
    </span>
  )
}

/** La lista completa: quién está, en qué estado y cuánto le toca. */
export function ParticipantsSheet({ item, open, onClose }: { item: Item; open: boolean; onClose: () => void }) {
  const { everyone, me } = usePlan(),
    { purchaseMembers } = useShared()
  const list = purchaseMembers.filter(p => p.item_id === item.id)
  return (
    <Sheet open={open} onClose={onClose} title={`Participantes en ${item.name}`}>
      <ul className="tarjeta divide-y divide-borde/70">
        {list.map(p => {
          const m = everyone.find(x => x.id === p.member_id),
            share = shareOf(item, list, p.member_id)
          return (
            <li key={p.id} data-testid="participa" className="flex items-center gap-3 px-3.5 py-2.5">
              <Avatar a={m?.avatar} size={40} />
              <span className="min-w-0 flex-1">
                <b className="block truncate">
                  {m?.display_name ?? 'Alguien'}
                  {p.member_id === me.id && ' (tú)'}
                </b>
                {me.role === 'owner' && m?.username && (
                  <span className="block text-[13px] text-gris">@{m.username}</span>
                )}
                {p.status === 'confirmado' && (
                  <span className="block text-[13px] text-gris">
                    {p.quantity != null
                      ? `Pide ${amount(p.quantity, item.unit)}`
                      : `Le tocan ${amount(share, item.unit)}`}
                  </span>
                )}
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${p.status === 'confirmado' ? 'bg-[#e9f0dc] text-pino' : p.status === 'invitado' ? 'bg-[#f6ead2]' : 'bg-arena text-gris'}`}
              >
                {JOINED[p.status]}
              </span>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

/** Mi participación y la de los demás en una compra común. */
export function CommonPanel({ item }: { item: Item }) {
  const { eventId, me, members, toast } = usePlan(),
    { purchaseMembers } = useShared(),
    who = useWho()
  const list = purchaseMembers.filter(p => p.item_id === item.id),
    mine = list.find(p => p.member_id === me.id)
  const [all, setAll] = useState(false),
    [manage, setManage] = useState(false),
    [pick, setPick] = useState(new Set<string>()),
    [qty, setQty] = useState('')
  useEffect(() => {
    setQty(dec(mine?.quantity))
  }, [mine?.quantity]) // eslint-disable-line
  const put = (member_id: string, patch: Partial<PurchaseMember>) => {
    const cur = list.find(p => p.member_id === member_id)
    return save('purchase_members', {
      id: `${item.id}:${member_id}`,
      event_id: eventId,
      item_id: item.id,
      member_id,
      status: cur?.status ?? 'invitado',
      quantity: cur?.quantity ?? null,
      ...patch,
    })
  }
  const confirmed = list.filter(p => p.status === 'confirmado').length
  const owns = who.admin || item.owner_id === me.id
  const apply = async () => {
    for (const m of members) {
      const cur = list.find(p => p.member_id === m.id)
      if (pick.has(m.id) && !cur) await put(m.id, { status: m.id === me.id ? 'confirmado' : 'invitado' })
      else if (!pick.has(m.id) && cur) await remove('purchase_members', cur.id)
    }
    setManage(false)
    toast('Participantes actualizados')
  }
  return (
    <section className="space-y-3" aria-label="Participantes de la compra">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">Participantes</h3>
        <span className="text-sm text-gris">
          {confirmed} de {list.filter(p => p.status !== 'no_participa').length} confirmados
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Faces rows={list} />
        <button type="button" className="min-h-11 text-sm font-semibold text-granate" onClick={() => setAll(true)}>
          Ver todos ({list.length})
        </button>
      </div>
      <div className="tarjeta space-y-3 p-3.5">
        <p className="text-sm font-semibold">
          {mine ? `Tu participación: ${JOINED[mine.status].toLowerCase()}` : 'No estás en la lista de participantes'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Btn
            kind={mine?.status === 'confirmado' ? 'primary' : 'soft'}
            aria-pressed={mine?.status === 'confirmado'}
            onClick={async () => {
              await put(me.id, { status: 'confirmado' })
              done()
            }}
          >
            <Check size={18} />
            Participo
          </Btn>
          <Btn
            kind={mine?.status === 'no_participa' ? 'primary' : 'soft'}
            aria-pressed={mine?.status === 'no_participa'}
            onClick={() => void put(me.id, { status: 'no_participa' })}
          >
            No participo
          </Btn>
        </div>
        {mine?.status === 'confirmado' && (
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field label="Cuánto quiero yo (opcional)">
                <input
                  className="campo"
                  inputMode="decimal"
                  placeholder="A partes iguales"
                  value={qty}
                  onChange={e => setQty(e.target.value.replace(/[^\d.,]/g, ''))}
                />
              </Field>
            </div>
            <Btn
              kind="white"
              onClick={async () => {
                await put(me.id, { quantity: qty.trim() ? num(qty) : null })
                toast('Guardado')
              }}
            >
              Guardar
            </Btn>
          </div>
        )}
      </div>
      {owns &&
        (manage ? (
          <div className="space-y-3">
            <ParticipantPicker value={pick} onChange={setPick} />
            <div className="flex gap-2">
              <Btn kind="soft" onClick={() => setManage(false)}>
                Cancelar
              </Btn>
              <Btn full onClick={() => void apply()}>
                Guardar participantes
              </Btn>
            </div>
          </div>
        ) : (
          <Btn
            kind="white"
            full
            onClick={() => {
              setPick(new Set(list.map(p => p.member_id)))
              setManage(true)
            }}
          >
            <UserPlus size={18} />
            Elegir participantes
          </Btn>
        ))}
      <ParticipantsSheet item={item} open={all} onClose={() => setAll(false)} />
    </section>
  )
}

/** Cuántos lo quieren y cuántos pasan. */
export function interest(item: Item, responses: Response[]) {
  const all = responsesOf(item.id, responses)
  return { want: all.filter(r => r.response === 'quiero').length, pass: all.filter(r => r.response === 'paso').length }
}
