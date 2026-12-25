'use client'
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  ChevronDown,
  Copy,
  Download,
  FileText,
  MessageCircle,
  Plus,
  ReceiptText,
  ScanLine,
  Share2,
  ShoppingBag,
  Wallet,
} from 'lucide-react'
import { usePlan, useRows, useShared } from '@/components/app'
import { OfferCard, useWho } from '@/components/entry'
import { AddFab, ItemRow, ItemSheet, sortItems } from '@/components/items'
import { Faces, JOINED, ParticipantsSheet, useBuyAll, useFacts } from '@/components/shop'
import { Tabs } from '@/components/tabs'
import {
  Avatar,
  btn,
  Btn,
  Empty,
  Garland,
  Header,
  Icon3D,
  Note,
  Progress,
  Segmented,
  Stats,
  Toggle,
} from '@/components/ui'
import { update } from '@/lib/db'
import {
  availableOf,
  can,
  consolidate,
  coverageOffers,
  expenses,
  exportLines,
  fmtAmount,
  isShop,
  needsOf,
  similarGroups,
  statusLabel,
  type Group,
} from '@/lib/entries'
import { CATEGORIES } from '@/lib/icons'
import { downloadFile } from '@/lib/ics'
import { euro, isBought } from '@/lib/menu'
import { textPdf } from '@/lib/pdf'
import { fmtShort } from '@/lib/time'
import type { Item } from '@/lib/types'

export default function Page() {
  return (
    <Suspense>
      <Shopping />
    </Suspense>
  )
}
type View = 'comun' | 'comprar' | 'compartido' | 'comprado'
function Shopping() {
  const asked = useSearchParams().get('v') as View | null,
    [view, setView] = useState<View>(asked && ['comprar', 'compartido', 'comprado'].includes(asked) ? asked : 'comun'),
    [edit, setEdit] = useState<Item | null>(null),
    [add, setAdd] = useState(false)
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header title="Compra común" sub="Lo que se compra entre varios y todo lo que falta." />
      <Tabs />
      <div className="mt-4 px-5 lg:max-w-xl lg:px-0">
        <Segmented<View>
          label="Qué ver"
          value={view}
          onChange={setView}
          options={[
            ['comun', 'En común'],
            ['comprar', 'Por comprar'],
            ['compartido', 'Se comparte'],
            ['comprado', 'Comprado'],
          ]}
        />
      </div>
      {view === 'comun' ? (
        <Common onEdit={setEdit} onAdd={() => setAdd(true)} />
      ) : view === 'comprar' ? (
        <ToBuy onEdit={setEdit} />
      ) : view === 'compartido' ? (
        <Shared onEdit={setEdit} />
      ) : (
        <Bought onEdit={setEdit} />
      )}
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
      <ItemSheet open={add} type="common" onClose={() => setAdd(false)} />
      {view !== 'comprado' && <AddFab />}
    </>
  )
}

/** Solo lo que alguien creó expresamente como compra en común. */
function Common({ onEdit, onAdd }: { onEdit: (i: Item) => void; onAdd: () => void }) {
  const items = useRows('items')
    .filter(i => i.entry_type === 'common')
    .sort(sortItems)
  return (
    <>
      <div className="mt-4 px-5 lg:max-w-md lg:px-0">
        <Btn full onClick={onAdd}>
          <Plus size={18} />
          Nueva compra en común
        </Btn>
      </div>
      {items.length ? (
        <ul className="mt-4 space-y-3 px-5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 lg:px-0">
          {items.map(i => (
            <CommonCard key={i.id} item={i} onEdit={() => onEdit(i)} />
          ))}
        </ul>
      ) : (
        <div className="mt-6">
          <Empty e="🛒" title="Aún no hay compras en común">
            Crea una para lo que vais a pagar o compartir entre varias personas y elige quién participa.
          </Empty>
        </div>
      )}
    </>
  )
}
function CommonCard({ item, onEdit }: { item: Item; onEdit: () => void }) {
  const { me, nameOf } = usePlan(),
    { purchaseMembers } = useShared(),
    facts = useFacts(),
    [all, setAll] = useState(false)
  const list = purchaseMembers.filter(p => p.item_id === item.id),
    mine = list.find(p => p.member_id === me.id),
    pending = needsOf(item, facts).filter(n => n.pending > 0)
  const buyer = item.completed ? item.completed_by : item.assigned_to
  return (
    <li className="tarjeta p-4" data-testid="comun">
      <button
        type="button"
        onClick={onEdit}
        className="flex w-full items-center gap-3 text-left"
        aria-label={`Abrir ${item.name}`}
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-marfil">
          <Icon3D e={item.icon} size={40} />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[17px] leading-snug">{item.name}</b>
          <span className="block text-[13px] text-gris">
            {CATEGORIES.find(c => c.key === item.category)?.label ?? 'Otros'} · {fmtAmount(item.quantity, item.unit)}
            {item.brand && ` · ${item.brand}`}
          </span>
          <span className="block text-[13px] text-gris">
            {item.created_by ? `Creado por ${nameOf(item.created_by)}` : 'De la lista común'}
          </span>
        </span>
      </button>
      {item.description && <p className="mt-2 text-sm">{item.description}</p>}
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span
          className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${item.completed ? 'bg-[#e9f0dc] text-pino' : 'bg-[#f6ead2]'}`}
        >
          {statusLabel(item)}
        </span>
        {buyer && <span>{item.completed ? `Comprado por ${nameOf(buyer)}` : `Se encarga ${nameOf(buyer)}`}</span>}
        {pending.length > 0 && (
          <span className="font-semibold text-granate">
            Falta {pending.map(n => fmtAmount(n.pending, n.unit)).join(' y ')}
          </span>
        )}
      </p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Faces rows={list} />
        <button type="button" className="min-h-11 text-sm font-semibold text-granate" onClick={() => setAll(true)}>
          Ver todos ({list.length})
        </button>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className={`mt-1 flex min-h-12 w-full items-center justify-center rounded-full text-sm font-semibold ${mine?.status === 'invitado' ? 'bg-granate text-white shadow-boton' : 'bg-arena'}`}
      >
        {mine?.status === 'invitado'
          ? 'Te han invitado: responde'
          : mine
            ? `Tú: ${JOINED[mine.status].toLowerCase()}`
            : 'Ver la compra'}
      </button>
      <ParticipantsSheet item={item} open={all} onClose={() => setAll(false)} />
    </li>
  )
}

function ToBuy({ onEdit }: { onEdit: (i: Item) => void }) {
  const { event, members, nameOf, toast, people } = usePlan(),
    who = useWho(),
    facts = useFacts()
  const [cat, setCat] = useState(''),
    [person, setPerson] = useState(''),
    [onlyPending, setOnlyPending] = useState(false)
  const all = consolidate(facts)
  const groups = all.filter(
    g =>
      (!cat || g.category === cat) &&
      (!person || g.demands.some(d => d.member === person) || g.buyers.includes(person)) &&
      (!onlyPending || g.pending > 0),
  )
  const cats = CATEGORIES.filter(c => all.some(g => g.category === c.key)),
    offers = coverageOffers(facts),
    alike = similarGroups(all)
  const money = expenses(facts, people)
  const title = `${event.name}: lista de compra del grupo`,
    lines = () => exportLines(groups, nameOf),
    text = () => [title, '', ...lines()].join('\n')
  const copy = async () => {
    await navigator.clipboard.writeText(text())
    toast('Lista copiada')
  }
  const share = async () => {
    if (navigator.share) await navigator.share({ title, text: text() }).catch(() => {})
    else await copy()
  }
  const pdf = () => {
    const url = URL.createObjectURL(new Blob([textPdf(title, lines())], { type: 'application/pdf' })),
      a = document.createElement('a')
    a.href = url
    a.download = 'lista-de-compra.pdf'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
  if (!all.length)
    return (
      <div className="mt-6">
        <Empty e="🛒" title="Aún no hay nada que comprar">
          Apunta lo que quieres o propón una compra para todos con el botón «+».
        </Empty>
      </div>
    )
  return (
    <>
      <div className="mt-4 px-5 lg:px-0">
        <div className="tarjeta p-4">
          <Stats
            items={[
              { icon: <b className="text-2xl">{all.length}</b>, text: 'productos' },
              {
                icon: <b className="text-2xl text-granate">{all.filter(g => g.pending > 0).length}</b>,
                text: 'pendientes',
              },
              { icon: <b className="text-2xl text-pino">{all.filter(g => !g.pending).length}</b>, text: 'completos' },
            ]}
          />
        </div>
      </div>
      <div
        className="sin-barra mt-4 flex gap-2 overflow-x-auto px-5 lg:px-0"
        role="group"
        aria-label="Filtrar por categoría"
      >
        {[{ key: '', label: 'Todo' }, ...cats].map(c => (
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
      <div className="mt-3 flex items-center gap-3 px-5 lg:max-w-lg lg:px-0">
        <select
          aria-label="Filtrar por persona"
          className="campo !w-auto min-w-0 flex-1"
          value={person}
          onChange={e => setPerson(e.target.value)}
        >
          <option value="">De todo el mundo</option>
          {members.map(m => (
            <option key={m.id} value={m.id}>
              {m.display_name}
            </option>
          ))}
        </select>
        <div className="w-36 shrink-0">
          <Toggle on={onlyPending} onChange={setOnlyPending} label="Solo pendiente" />
        </div>
      </div>
      {alike.map(([a, b]) => (
        <div key={a.key + b.key} className="mx-5 mt-3 lg:mx-0">
          <Note>
            ¿Son lo mismo «{a.name}» y «{b.name}»? De momento van por separado.
            {who.admin && (
              <button
                type="button"
                className="ml-1 min-h-11 font-bold underline"
                onClick={async () => {
                  for (const e of b.items) await update('items', e.id, { name: a.name })
                  toast('Unificados como ' + a.name)
                }}
              >
                Sí, juntar como «{a.name}»
              </button>
            )}
          </Note>
        </div>
      ))}
      <ul className="mt-3 space-y-3 px-5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 lg:px-0">
        {groups.map(g => (
          <GroupCard
            key={g.key}
            group={g}
            offers={offers.filter(o => g.items.some(e => e.id === o.want.id))}
            onEdit={onEdit}
          />
        ))}
      </ul>
      {!groups.length && <p className="py-8 text-center text-gris">Nada coincide con estos filtros.</p>}
      <section className="mt-7 px-5 lg:px-0">
        <h2 className="mb-2 font-bold">Llevarte la lista</h2>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <Btn kind="white" onClick={pdf}>
            <FileText size={18} />
            PDF
          </Btn>
          <Btn
            kind="white"
            onClick={() => downloadFile('lista-de-compra.txt', '\ufeff' + text(), 'text/plain;charset=utf-8')}
          >
            <Download size={18} />
            Texto
          </Btn>
          <a
            className={btn('white')}
            href={'https://wa.me/?text=' + encodeURIComponent(text())}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={18} />
            WhatsApp
          </a>
          <Btn kind="white" onClick={() => void copy()}>
            <Copy size={18} />
            Copiar
          </Btn>
          <Btn className="col-span-2 lg:col-span-1" onClick={() => void share()}>
            <Share2 size={18} />
            Compartir
          </Btn>
        </div>
      </section>
      {(money.spent > 0 || money.estimated > 0) && (
        <section className="mt-7 px-5 lg:px-0">
          <h2 className="mb-2 font-bold">Cuentas</h2>
          <div className="tarjeta space-y-2 p-4 text-sm">
            {money.estimated > 0 && (
              <p className="flex justify-between">
                <span>Estimado</span>
                <b>{euro(money.estimated)}</b>
              </p>
            )}
            <p className="flex justify-between">
              <span>Gastado</span>
              <b>{euro(money.spent)}</b>
            </p>
            {money.shared > 0 && (
              <p className="flex justify-between">
                <span>Compra común, por persona ({people})</span>
                <b>{euro(money.perHead)}</b>
              </p>
            )}
            {Object.entries(money.paid).map(([id, n]) => (
              <p key={id} className="flex justify-between text-gris">
                <span>Ha pagado {nameOf(id)}</span>
                <b>{euro(n)}</b>
              </p>
            ))}
            {Object.entries(money.own).map(([id, n]) => (
              <p key={id} className="flex justify-between text-gris">
                <span>Para {nameOf(id)}</span>
                <b>{euro(n)}</b>
              </p>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

function GroupCard({
  group: g,
  offers,
  onEdit,
}: {
  group: Group
  offers: ReturnType<typeof coverageOffers>
  onEdit: (i: Item) => void
}) {
  const { everyone, nameOf, toast } = usePlan(),
    who = useWho(),
    buyAll = useBuyAll(),
    [open, setOpen] = useState(true)
  const takeable = g.items.filter(e => can.take(e, who) && !e.assigned_to),
    mine = g.items.filter(e => e.assigned_to === who.id && !e.completed)
  const buy = async () => {
    for (const e of mine) await buyAll(e, g.unit)
    toast(`${g.name}: comprado`)
  }
  const state = !g.pending
    ? g.bought
      ? 'Comprada'
      : 'Cubierto'
    : g.bought
      ? 'Parcialmente comprada'
      : g.buyers.length
        ? 'Alguien se encarga'
        : 'Pendiente'
  return (
    <li className="tarjeta overflow-hidden" data-testid="grupo">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 p-3.5 text-left"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-marfil">
          <Icon3D e={g.icon} size={34} />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[16px] leading-snug">
            {g.name}
            {g.priority && g.pending > 0 && (
              <span className="ml-1.5 rounded-full bg-[#fbe4e7] px-2 py-0.5 text-[11px] text-vino">Prioritario</span>
            )}
          </b>
          <span className="block text-[13px] text-gris">
            {fmtAmount(g.requested, g.unit)}
            {g.covered > 0 && ` · cubierto ${fmtAmount(g.covered, g.unit)}`}
            {g.bought > 0 && ` · comprado ${fmtAmount(g.bought, g.unit)}`}
          </span>
          <span className={`block text-[13px] font-semibold ${g.pending ? 'text-granate' : 'text-pino'}`}>
            {g.pending ? `Falta ${fmtAmount(g.pending, g.unit)} · ` : ''}
            {state}
          </span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-gris transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-borde/70 px-3.5 pb-3">
          {g.variants.map(v => (
            <div key={v.brand || '-'} className="pt-2.5">
              {(v.brand || g.variants.length > 1) && (
                <p className="text-[13px] font-bold">
                  {v.brand || 'Sin marca preferida'} · {fmtAmount(v.requested, g.unit)}
                </p>
              )}
              <ul>
                {v.demands.map(d => {
                  const e = d.item,
                    m = everyone.find(x => x.id === d.member),
                    forAll = e.entry_type === 'common' || !d.member
                  return (
                    <li key={e.id + d.member}>
                      <button
                        type="button"
                        onClick={() => onEdit(e)}
                        className="flex min-h-12 w-full items-center gap-2.5 text-left text-sm"
                      >
                        <Avatar a={forAll ? '🎄' : m?.avatar} size={28} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">
                            <b>{forAll ? 'Para todos' : nameOf(d.member)}</b> · {fmtAmount(d.quantity, d.unit)}
                            {d.alternatives && <span className="text-gris"> · vale {d.alternatives}</span>}
                          </span>
                          <span className="block truncate text-[12px] text-gris">
                            {statusLabel(e)}
                            {e.assigned_to && ` · ${nameOf(e.assigned_to)}`}
                            {e.bought_brand && e.bought_brand !== d.brand && ` · se ha cogido ${e.bought_brand}`}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          {offers.length > 0 && (
            <div className="mt-2 space-y-2">
              {offers.map(o => (
                <OfferCard key={o.want.id + o.supply.id} offer={o} />
              ))}
            </div>
          )}
          {(takeable.length > 0 || mine.length > 0) && (
            <div className="mt-2 flex flex-wrap gap-2">
              {takeable.length > 0 && (
                <Btn
                  onClick={async () => {
                    for (const e of takeable)
                      await update('items', e.id, {
                        assigned_to: who.id,
                        status: e.status === 'pendiente' ? 'asignado' : e.status,
                      })
                    toast(`Te encargas de ${g.name}`)
                  }}
                >
                  Me encargo
                </Btn>
              )}
              {mine.length > 0 && (
                <>
                  <Btn kind="white" onClick={() => void buy()}>
                    Ya lo he comprado
                  </Btn>
                  <Btn
                    kind="soft"
                    onClick={async () => {
                      for (const e of mine)
                        await update('items', e.id, {
                          assigned_to: null,
                          status: e.status === 'asignado' ? 'pendiente' : e.status,
                        })
                      toast('Vuelve a quedar libre')
                    }}
                  >
                    Soltar
                  </Btn>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  )
}

function Shared({ onEdit }: { onEdit: (i: Item) => void }) {
  const { nameOf } = usePlan(),
    items = useRows('items'),
    coverage = useRows('entry_coverage')
  const shared = items
    .filter(i => i.entry_type === 'bring' && i.shareable)
    .sort(
      (a, b) =>
        Number(availableOf(b, coverage) > 0) - Number(availableOf(a, coverage) > 0) ||
        a.name.localeCompare(b.name, 'es'),
    )
  if (!shared.length)
    return (
      <div className="mt-6">
        <Empty e="🤝" title="Nadie ha marcado nada para compartir">
          Cuando alguien apunte algo que lleva y diga que se puede usar, aparecerá aquí.
        </Empty>
      </div>
    )
  return (
    <ul className="tarjeta mx-5 mt-4 divide-y divide-borde/70 lg:mx-0">
      {shared.map(i => (
        <li key={i.id}>
          <button
            type="button"
            onClick={() => onEdit(i)}
            className="flex min-h-[68px] w-full items-center gap-3 px-3.5 text-left"
          >
            <Icon3D e={i.icon} size={34} />
            <span className="min-w-0 flex-1">
              <b className="block truncate">
                {i.name}
                {i.brand && ` ${i.brand}`}
              </b>
              <span className="block text-[13px] text-gris">
                {nameOf(i.owner_id)} · {statusLabel(i)}
              </span>
            </span>
            <span
              className={`text-right text-sm font-bold ${availableOf(i, coverage) > 0 ? 'text-pino' : 'text-gris'}`}
            >
              {availableOf(i, coverage) > 0 ? `Quedan ${fmtAmount(availableOf(i, coverage), i.unit)}` : 'Reservado'}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Historial de compras: qué hay comprado, quién lo compró y qué sigue pendiente. */
function Bought({ onEdit }: { onEdit: (i: Item) => void }) {
  const { event, people, nameOf, everyone } = usePlan(),
    facts = useFacts(),
    [by, setBy] = useState<'categoria' | 'persona'>('categoria')
  const receipts = useRows('receipts').sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
  const items = facts.items.filter(isBought),
    records = [...facts.purchases].sort((a, b) => b.bought_at.localeCompare(a.bought_at))
  const spent = expenses(facts, people).spent,
    waiting = facts.items.filter(i => isShop(i) && i.visibility === 'grupo' && !i.completed)
  const paidOf = (list: Item[]) => list.reduce((s, i) => s + (i.price ?? 0), 0)
  const cats = CATEGORIES.map(c => ({ c, list: items.filter(i => i.category === c.key) })).filter(g => g.list.length)
  const buyers = [
    ...new Set([...records.map(p => p.member_id), ...waiting.flatMap(i => (i.assigned_to ? [i.assigned_to] : []))]),
  ]
  return (
    <>
      <div className="mt-4 px-5 lg:px-0">
        <div className="tarjeta p-4">
          <Stats
            items={[
              {
                icon: <ShoppingBag size={20} />,
                text: `${items.length} ${items.length === 1 ? 'comprado' : 'comprados'}`,
              },
              {
                icon: <ReceiptText size={20} />,
                text: `${receipts.length} ${receipts.length === 1 ? 'ticket' : 'tickets'}`,
              },
              { icon: <Wallet size={20} />, text: euro(spent) },
            ]}
          />
          {event.budget != null && event.budget > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="text-gris">Presupuesto: {euro(event.budget)}</span>
                <b className={spent > event.budget ? 'text-granate' : 'text-pino'}>
                  {spent > event.budget
                    ? `${euro(spent - event.budget)} de más`
                    : `Quedan ${euro(event.budget - spent)}`}
                </b>
              </div>
              <Progress v={Math.min(1, spent / event.budget)} label="Presupuesto gastado" />
            </div>
          )}
          {spent > 0 && (
            <p className="mt-3 text-center text-sm text-gris">
              Sale a <b className="text-tinta">{euro(spent / people)}</b> por persona entre {people}.
            </p>
          )}
          <p className="mt-3 text-center text-sm text-gris">
            {waiting.length} por comprar · {waiting.filter(i => i.assigned_to).length} con alguien encargado.
          </p>
        </div>
        {records.some(p => p.price == null) && spent > 0 && (
          <div className="mt-3">
            <Note>Hay compras sin precio: no están sumadas en el total.</Note>
          </div>
        )}
        <Link href="/tickets/" className={btn('primary', true) + ' mt-3'}>
          <ScanLine size={19} />
          Escanear ticket
        </Link>
      </div>
      <div className="mt-5 px-5 lg:max-w-md lg:px-0">
        <Segmented
          label="Agrupar"
          value={by}
          onChange={setBy}
          options={[
            ['categoria', 'Por categoría'],
            ['persona', 'Por persona'],
          ]}
        />
      </div>
      {by === 'categoria' &&
        cats.map(({ c, list }) => (
          <section key={c.key} className="mt-5 px-5 lg:px-0">
            <h2 className="mb-2 flex items-center gap-2 font-bold">
              <Icon3D e={c.icon} size={26} />
              {c.label}
              <span className="font-medium text-gris">{list.length}</span>
              {paidOf(list) > 0 && <span className="ml-auto text-sm">{euro(paidOf(list))}</span>}
            </h2>
            <ul className="tarjeta overflow-hidden">
              {list.map(x => (
                <ItemRow key={x.id} item={x} onEdit={() => onEdit(x)} />
              ))}
            </ul>
          </section>
        ))}
      {by === 'persona' &&
        buyers.map(id => {
          const mine = records.filter(p => p.member_id === id),
            left = waiting.filter(i => i.assigned_to === id)
          return (
            <section key={id} className="mt-5 px-5 lg:px-0" aria-label={`Compras de ${nameOf(id)}`}>
              <h2 className="mb-2 flex items-center gap-2 font-bold">
                <Avatar a={everyone.find(m => m.id === id)?.avatar} size={28} />
                {nameOf(id)}
              </h2>
              <ul className="tarjeta divide-y divide-borde/70 px-3.5 text-sm">
                {mine.map(p => {
                  const i = facts.items.find(x => x.id === p.item_id)
                  return (
                    i && (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => onEdit(i)}
                          className="flex min-h-14 w-full items-center gap-3 text-left"
                        >
                          <Icon3D e={i.icon} size={28} />
                          <span className="min-w-0 flex-1">
                            <b className="block truncate">
                              {i.name}
                              {i.entry_type === 'common' && ' (en común)'}
                            </b>
                            <span className="block text-[12px] text-gris">
                              {fmtAmount(p.quantity, p.unit)} · {fmtShort(p.bought_at)}
                              {p.delivered_at ? ' · Entregado' : ''}
                            </span>
                          </span>
                          {p.price != null && <b>{euro(p.price)}</b>}
                        </button>
                      </li>
                    )
                  )
                })}
                {left.map(i => (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => onEdit(i)}
                      className="flex min-h-14 w-full items-center gap-3 text-left"
                    >
                      <Icon3D e={i.icon} size={28} />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate">{i.name}</b>
                        <span className="block text-[12px] font-semibold text-granate">Pendiente de compra</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      {!items.length && !records.length && (
        <div className="mt-6">
          <Empty e="🛒" title="Aún no hay nada comprado">
            Marca productos como comprados o escanea un ticket.
          </Empty>
        </div>
      )}
      {receipts.length > 0 && (
        <section className="mt-7 px-5 lg:px-0">
          <h2 className="mb-2 font-bold">Tickets guardados</h2>
          <ul className="tarjeta divide-y divide-borde/70">
            {receipts.map(r => (
              <li key={r.id}>
                <Link href={`/tickets/?id=${r.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2">
                  <Icon3D e="🧾" size={36} />
                  <span className="flex-1">
                    <b className="block">{r.store || 'Ticket'}</b>
                    <span className="text-[13px] text-gris">
                      {r.purchased_at?.split('-').reverse().join('/') ?? 'Sin fecha'} · {nameOf(r.created_by)}
                    </span>
                  </span>
                  {r.total != null && <b>{euro(r.total)}</b>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
