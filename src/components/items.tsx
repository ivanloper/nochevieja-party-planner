'use client'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  CloudOff,
  CloudUpload,
  Flag,
  Lock,
  Minus,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react'
import { insert, remove, restore, update } from '@/lib/db'
import {
  can,
  ENTRY_DEFAULTS,
  fmtAmount,
  isShop,
  isShopping,
  patchState,
  productKey,
  responseOf,
  statusLabel,
  suggestName,
} from '@/lib/entries'
import { CATEGORIES, ICON_CHOICES, category, guess, norm } from '@/lib/icons'
import { pop, audioReady } from '@/lib/sound'
import type { EntryType, Item, List } from '@/lib/types'
import { usePlan, useRows, useShared } from './app'
import { save as saveRow } from '@/lib/db'
import { BringPanel, useWho } from './entry'
import {
  CommonPanel,
  Faces,
  ParticipantPicker,
  ResponsePanel,
  ShoppingPanel,
  UnitList,
  useBuyAll,
  useFacts,
  useReply,
} from './shop'
import { Avatar, Btn, Field, Icon3D, RoundBtn, Sheet, Toggle } from './ui'

export const newItem = (o: Partial<Item> & { event_id: string; list_id: string; name: string }): Item => {
  const g = guess(o.name, o.category ?? 'otros')
  return {
    ...ENTRY_DEFAULTS,
    id: crypto.randomUUID(),
    category: g.category,
    icon: g.icon,
    quantity: 1,
    unit: '',
    notes: '',
    assigned_to: null,
    completed: false,
    completed_by: null,
    completed_at: null,
    priority: 'normal',
    price: null,
    receipt_id: null,
    sort_order: Date.now(),
    created_by: null,
    created_at: new Date().toISOString(),
    ...o,
    owner_id: o.owner_id ?? o.created_by ?? null,
    status: o.status ?? (o.entry_type === 'bring' ? 'llevare' : 'pendiente'),
  }
}
/** ¿Se puede pulsar el botón redondo? En una compra, deshacer solo puede quien compró (u organiza). */
export function useCanToggle() {
  const who = useWho(),
    { purchases } = useShared()
  return (i: Item) =>
    can.state(i, who) &&
    (!isShop(i) || !i.completed || who.admin || purchases.some(p => p.item_id === i.id && p.member_id === who.id))
}
export function useToggle() {
  const who = useWho(),
    { purchases } = useShared(),
    buyAll = useBuyAll()
  return async (i: Item) => {
    const marking = !i.completed
    if (marking) {
      if (audioReady()) pop()
      navigator.vibrate?.(12)
    }
    if (!isShop(i))
      return update(
        'items',
        i.id,
        patchState(
          i,
          i.entry_type === 'bring' ? (i.completed ? 'preparado' : 'llevado') : i.completed ? 'pendiente' : 'hecho',
          who,
        ),
      )
    // Marcar algo como comprado es apuntar una compra; desmarcarlo, anular las tuyas
    if (marking) await buyAll(i)
    else
      for (const p of purchases.filter(p => p.item_id === i.id && (who.admin || p.member_id === who.id)))
        await remove('purchases', p.id)
  }
}
export function ItemRow({
  item,
  onEdit,
  move,
}: {
  item: Item
  onEdit: () => void
  move?: { up?: () => void; down?: () => void }
}) {
  const { everyone, me, nameOf } = usePlan(),
    who = useWho(),
    toggle = useToggle(),
    canToggle = useCanToggle(),
    shared = useShared(),
    unsaved = shared.unsaved.get(item.id)
  const owner = item.owner_id ? nameOf(item.owner_id) : '',
    avatar = everyone.find(m => m.id === (item.assigned_to ?? (item.entry_type === 'bring' ? item.owner_id : null)))
  const wanted =
      item.entry_type === 'product'
        ? shared.responses.filter(r => r.item_id === item.id && r.response === 'quiero').length
        : 0,
    mine = responseOf(item.id, me.id, shared.responses)
  const lead =
    item.completed && item.completed_by
      ? `${isShop(item) ? 'Comprado' : 'Hecho'} por ${nameOf(item.completed_by)}`
      : wanted
        ? mine?.response === 'quiero'
          ? wanted === 1
            ? 'Lo quieres tú'
            : `Lo quieres tú y ${wanted - 1} más`
          : `Lo quieren ${wanted}`
        : !owner
          ? ''
          : item.entry_type === 'bring'
            ? `Lo lleva ${owner}`
            : item.entry_type === 'task'
              ? `Tarea de ${owner}`
              : `Añadido por ${owner}`
  const sub = [item.quantity !== 1 || item.unit ? fmtAmount(item.quantity, item.unit) : '', item.brand, lead]
    .filter(Boolean)
    .join(' · ')
  const chips = [
    item.entry_type === 'bring' ? (item.shareable ? 'Compartible' : 'Personal') : '',
    !['pendiente', 'comprado', 'hecho', 'llevare'].includes(item.status) ? statusLabel(item) : '',
  ].filter(Boolean)
  const allowed = canToggle(item),
    inside = item.entry_type === 'common' ? shared.purchaseMembers.filter(p => p.item_id === item.id) : []
  return (
    <li className="flex items-center gap-1 border-b border-borde/70 last:border-0">
      <button
        type="button"
        onClick={onEdit}
        className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left"
        aria-label={`${can.edit(item, who) ? 'Editar' : 'Ver'} ${item.name}`}
      >
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-2xl bg-marfil ${item.completed ? 'opacity-55' : ''}`}
        >
          <Icon3D e={item.icon} size={31} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`flex items-center gap-1.5 text-[16px] leading-snug font-semibold ${item.completed ? 'text-gris line-through decoration-1' : ''}`}
          >
            <span className="line-clamp-2">{item.name}</span>
            {item.priority === 'alta' && !item.completed && (
              <Flag size={14} className="shrink-0 fill-granate text-granate" aria-label="Prioritario" />
            )}
            {item.notes && <StickyNote size={14} className="shrink-0 text-gris" aria-label="Con notas" />}
            {item.visibility === 'privado' && (
              <Lock size={13} className="shrink-0 text-gris" aria-label="Solo lo ves tú" />
            )}
          </span>
          {sub && <span className="mt-0.5 block truncate text-[13px] text-gris">{sub}</span>}
          {(chips.length > 0 || unsaved) && (
            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              {chips.map(c => (
                <span
                  key={c}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${c === 'Compartible' ? 'bg-[#e9f0dc] text-pino' : 'bg-arena'}`}
                >
                  {c}
                </span>
              ))}
              {unsaved === 'pendiente' && (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-gris">
                  <CloudUpload size={12} />
                  Pendiente de sincronizar
                </span>
              )}
              {unsaved === 'error' && (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-granate">
                  <CloudOff size={12} />
                  Error de sincronización
                </span>
              )}
            </span>
          )}
        </span>
        {inside.length > 0 ? (
          <Faces rows={inside} />
        ) : (
          avatar && <Avatar a={avatar.avatar} size={30} name={avatar.display_name} />
        )}
      </button>
      {move ? (
        <span className="flex pr-2">
          <button
            type="button"
            aria-label={`Subir ${item.name}`}
            disabled={!move.up}
            onClick={move.up}
            className="grid size-11 place-items-center"
          >
            <ArrowUp size={19} />
          </button>
          <button
            type="button"
            aria-label={`Bajar ${item.name}`}
            disabled={!move.down}
            onClick={move.down}
            className="grid size-11 place-items-center"
          >
            <ArrowDown size={19} />
          </button>
        </span>
      ) : (
        <button
          type="button"
          role="checkbox"
          aria-checked={item.completed}
          aria-label={item.name}
          disabled={!allowed}
          title={allowed ? undefined : 'Solo puede marcarlo quien se encarga'}
          onClick={() => void toggle(item)}
          className="grid size-14 shrink-0 place-items-center disabled:opacity-40"
        >
          <span
            className={`grid size-[29px] place-items-center rounded-full border-2 transition-colors ${item.completed ? 'hecho border-granate bg-granate text-white' : 'border-[#cbbfae] bg-white'}`}
          >
            {item.completed && <Check size={17} strokeWidth={3.2} />}
          </span>
        </button>
      )}
    </li>
  )
}
export function IconPicker({ value, onPick }: { value: string; onPick: (e: string) => void }) {
  return (
    <div className="grid max-h-60 grid-cols-7 gap-1.5 overflow-y-auto rounded-2xl bg-arena p-2">
      {ICON_CHOICES.map(e => (
        <button
          key={e}
          type="button"
          aria-label={'Icono ' + e}
          aria-pressed={value === e}
          onClick={() => onPick(e)}
          className={`grid aspect-square place-items-center rounded-xl ${value === e ? 'bg-white ring-2 ring-granate' : 'hover:bg-white/70'}`}
        >
          <Icon3D e={e} size={30} />
        </button>
      ))}
    </div>
  )
}
const KINDS: [EntryType, string, string, string][] = [
  ['product', '🙋', 'Quiero / necesito', 'Algo que quieres o necesitas: lo verá todo el grupo'],
  ['bring', '🎒', 'Yo lo llevo', 'Algo que vas a llevar tú'],
  ['common', '🛒', 'Compra en común', 'Para comprarlo entre varias personas'],
  ['task', '✅', 'Añadir una tarea', 'Algo que hay que hacer'],
]
const TITLE: Record<EntryType, string> = {
  product: 'Quiero o necesito',
  bring: 'Yo lo llevo',
  common: 'Compra en común',
  task: 'Tarea',
}
type Form = {
  name: string
  quantity: number
  unit: string
  notes: string
  description: string
  assigned_to: string | null
  priority: 'normal' | 'alta'
  brand: string
  brand_alternatives: string
  shareable: boolean
  visibility: 'grupo' | 'privado'
  status: Item['status']
  location: string
  price_estimate: string
  owner_id: string | null
}
const EMPTY: Form = {
  name: '',
  quantity: 1,
  unit: '',
  notes: '',
  description: '',
  assigned_to: null,
  priority: 'normal',
  brand: '',
  brand_alternatives: '',
  shareable: false,
  visibility: 'grupo',
  status: 'pendiente',
  location: '',
  price_estimate: '',
  owner_id: null,
}
const toForm = (i: Item): Form => ({
  name: i.name,
  quantity: i.quantity,
  unit: i.unit,
  notes: i.notes,
  description: i.description ?? '',
  assigned_to: i.assigned_to,
  priority: i.priority,
  brand: i.brand ?? '',
  brand_alternatives: i.brand_alternatives ?? '',
  shareable: !!i.shareable,
  visibility: i.visibility ?? 'grupo',
  status: i.status,
  location: i.location ?? '',
  price_estimate: i.price_estimate == null ? '' : String(i.price_estimate).replace('.', ','),
  owner_id: i.owner_id,
})
type Sheetp = { open: boolean; onClose: () => void; list?: List; item?: Item | null; type?: EntryType }
/** El «+»: primero qué quieres añadir y después solo los campos que hacen falta. */
export function ItemSheet({ open, onClose, list, item, type }: Sheetp) {
  const { eventId, me, members, nameOf, toast } = usePlan(),
    lists = useRows('lists'),
    items = useRows('items'),
    who = useWho(),
    target_ = useTargetList(),
    reply = useReply(),
    facts = useFacts()
  const [joined, setJoined] = useState(new Set<string>())
  const live = item ? (items.find(i => i.id === item.id) ?? item) : null
  const [f, setF] = useState<Form>(EMPTY),
    [base_, setBase] = useState<Form>(EMPTY),
    [kind, setKind] = useState<EntryType | null>(null),
    [icon, setIcon] = useState<string | null>(null),
    [cat, setCat] = useState<string | null>(null),
    [more, setMore] = useState(false),
    [pick, setPick] = useState(false),
    [target, setTarget] = useState('')
  // Se toma una foto al abrir: lo que llegue mientras escribes no borra lo tecleado
  useEffect(() => {
    if (!open) return
    setPick(false)
    setMore(false)
    setJoined(new Set([me.id]))
    setTarget(item?.list_id ?? list?.id ?? '')
    setKind(item?.entry_type ?? type ?? null)
    if (item) {
      const v = toForm(item)
      setF(v)
      setBase(v)
      setIcon(item.icon)
      setCat(item.category)
    } else {
      setF(EMPTY)
      setBase(EMPTY)
      setIcon(null)
      setCat(null)
    }
  }, [open, item?.id, list?.id, type]) // eslint-disable-line
  const base = list?.category ?? 'otros',
    auto = useMemo(() => guess(f.name, base), [f.name, base])
  const theIcon = icon ?? auto.icon,
    theCat = cat ?? (auto.known ? auto.category : base)
  const editable = !live || can.edit(live, who),
    suggestion = !item && f.name.trim().length > 2 ? suggestName(f.name, items) : null
  const reset = (again: Form) => {
    setF(again)
    setIcon(null)
    setCat(null)
  }
  // Con respuestas «Lo quiero», la cantidad la pone cada cual en su respuesta
  const answered =
    !!live &&
    live.entry_type === 'product' &&
    facts.responses.some(r => r.item_id === live.id && r.response === 'quiero')
  const save = async (again: boolean) => {
    const name = f.name.trim().replace(/\s+/g, ' ')
    if (!name || !kind) return
    // La ficha se vacía ya: lo que se escriba mientras se guarda es del siguiente producto
    if (again && !item) reset({ ...EMPTY, shareable: f.shareable, visibility: f.visibility })
    const estimate = f.price_estimate.trim() ? Math.max(0, Number(f.price_estimate.replace(',', '.')) || 0) : null
    const v = {
      name,
      icon: theIcon,
      category: theCat,
      quantity: f.quantity,
      unit: f.unit.trim(),
      notes: f.notes.trim(),
      description: f.description.trim(),
      priority: f.priority,
      brand: f.brand.trim(),
      brand_alternatives: f.brand_alternatives.trim(),
      shareable: kind === 'bring' && f.visibility === 'grupo' && f.shareable,
      visibility: f.visibility,
      location: f.location.trim(),
      price_estimate: estimate,
    }
    if (item && live) {
      // Solo se envía lo que de verdad has cambiado tú
      const was = {
        ...base_,
        name: item.name,
        icon: item.icon,
        category: item.category,
        price_estimate: item.price_estimate ?? null,
        shareable: !!item.shareable,
        list_id: item.list_id,
      } as Record<string, unknown>
      // Lo que es de la compra (quién se encarga y cómo va) se cambia desde su panel
      const now = {
        ...v,
        list_id: target,
        owner_id: f.owner_id,
        ...(isShop(item) ? {} : { assigned_to: f.assigned_to, status: f.status }),
      } as Record<string, unknown>
      was.description = item.description ?? ''
      if (answered) {
        delete now.quantity
        delete now.unit
      }
      const patch = Object.fromEntries(
        Object.entries(now).filter(([k, x]) => (k in was ? was[k] : (item as Record<string, unknown>)[k]) !== x),
      )
      if (Object.keys(patch).length) await update('items', item.id, patch)
      onClose()
      return
    }
    const mine = { quantity: v.quantity || 1, unit: v.unit, brand: v.brand, alternatives: v.brand_alternatives }
    // Si ya está en el catálogo no se repite: se apunta que tú también lo quieres
    const same =
      kind === 'product' && v.visibility === 'grupo'
        ? items.find(i => i.entry_type === 'product' && isShopping(i) && productKey(i.name) === productKey(name))
        : undefined
    if (same) {
      await reply(same, 'quiero', { ...mine, notes: v.notes })
      toast(`${same.name} ya estaba: apuntado que lo quieres`)
    } else {
      const list_id = target || (await target_(theCat)).id
      const made = newItem({
        ...v,
        event_id: eventId,
        list_id,
        entry_type: kind,
        created_by: me.id,
        owner_id: me.id,
        assigned_to: kind === 'task' ? f.assigned_to : null,
        status: kind === 'bring' ? (f.status === 'pendiente' ? 'llevare' : f.status) : 'pendiente',
        completed: kind === 'bring' && (f.status === 'llevado' || f.status === 'disponible'),
      })
      await insert('items', made)
      if (kind === 'product') await reply(made, 'quiero', mine)
      if (kind === 'common')
        for (const id of joined)
          await saveRow('purchase_members', {
            id: `${made.id}:${id}`,
            event_id: eventId,
            item_id: made.id,
            member_id: id,
            status: id === me.id ? 'confirmado' : 'invitado',
            quantity: null,
          })
    }
    if (!again) onClose()
    else if (!same) toast(`${name} añadido`)
  }
  const title = item
    ? editable
      ? isShop(item)
        ? 'Editar producto'
        : `Editar: ${TITLE[item.entry_type].toLowerCase()}`
      : item.name
    : kind
      ? TITLE[kind]
      : '¿Qué quieres añadir?'
  const footer = !kind ? undefined : !editable ? (
    <Btn kind="soft" full onClick={onClose}>
      Cerrar
    </Btn>
  ) : (
    <div className="flex gap-3">
      {item ? (
        <RoundBtn
          label="Eliminar producto"
          className="!size-12 !text-granate"
          onClick={async () => {
            const others =
              facts.responses.some(r => r.item_id === item.id && r.member_id !== me.id && r.response === 'quiero') ||
              facts.purchases.some(p => p.item_id === item.id)
            await remove('items', item.id)
            onClose()
            toast(
              others
                ? `${item.name} retirado. Quienes lo pidieron lo verán en «Mi actividad»`
                : `${item.name} eliminado`,
              { undo: () => void restore('items', item.id) },
            )
          }}
        >
          <Trash2 size={20} />
        </RoundBtn>
      ) : (
        <Btn kind="soft" className="shrink-0" disabled={!f.name.trim()} onClick={() => void save(true)}>
          Añadir otro
        </Btn>
      )}
      <Btn full disabled={!f.name.trim()} onClick={() => void save(false)}>
        {item ? 'Guardar cambios' : 'Añadir'}
      </Btn>
    </div>
  )
  const panel =
    live &&
    (live.entry_type === 'bring' ? (
      <BringPanel item={live} />
    ) : live.entry_type === 'task' ? null : (
      <div className="space-y-6">
        {live.entry_type === 'common' ? <CommonPanel item={live} /> : <ResponsePanel item={live} />}
        <ShoppingPanel item={live} />
      </div>
    ))
  return (
    <Sheet open={open} onClose={onClose} title={title} footer={footer}>
      {!kind ? (
        <ul className="space-y-2.5">
          {KINDS.map(([k, e, t, s]) => (
            <li key={k}>
              <button
                type="button"
                onClick={() => setKind(k)}
                className="tarjeta pulsar flex min-h-[76px] w-full items-center gap-4 p-3.5 text-left"
              >
                <Icon3D e={e} size={44} />
                <span>
                  <b className="block">{t}</b>
                  <span className="text-[13px] text-gris">{s}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : !editable && live ? (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="grid size-[58px] place-items-center rounded-2xl bg-white shadow-suave">
              <Icon3D e={live.icon} size={40} />
            </span>
            <div className="min-w-0">
              <p className="font-bold">
                {fmtAmount(live.quantity, live.unit)}
                {live.brand && ` · ${live.brand}`}
              </p>
              <p className="text-sm text-gris">
                {live.owner_id
                  ? `De ${nameOf(live.owner_id)}. Solo esa persona puede cambiarlo.`
                  : 'De la lista común. La cambia quien organiza.'}
              </p>
            </div>
          </div>
          {live.description && <p className="text-sm">{live.description}</p>}
          {live.brand_alternatives && <p className="text-sm">También vale: {live.brand_alternatives}</p>}
          {live.notes && <p className="text-sm">{live.notes}</p>}
          {live.location && <p className="text-sm text-gris">Dónde: {live.location}</p>}
          {panel}
        </div>
      ) : (
        <form
          onSubmit={e => {
            e.preventDefault()
            void save(!item)
          }}
          className="space-y-5"
        >
          <div className="flex gap-3">
            <button
              type="button"
              aria-label="Cambiar icono"
              aria-expanded={pick}
              onClick={() => setPick(!pick)}
              className="pulsar grid size-[58px] shrink-0 place-items-center rounded-2xl bg-white shadow-suave"
            >
              <Icon3D e={theIcon} size={40} />
            </button>
            <input
              autoFocus={!item}
              className="campo text-lg font-semibold"
              aria-label={kind === 'task' ? 'Qué hay que hacer' : 'Nombre del producto'}
              placeholder={
                kind === 'bring'
                  ? 'Ej.: altavoz, vodka, maleta…'
                  : kind === 'task'
                    ? 'Ej.: preparar las uvas'
                    : 'Ej.: gambas, cava, cerveza…'
              }
              maxLength={120}
              value={f.name}
              onChange={e => setF({ ...f, name: e.target.value })}
              enterKeyHint="done"
            />
          </div>
          {suggestion && (
            <button
              type="button"
              onClick={() => setF({ ...f, name: suggestion })}
              className="w-full rounded-2xl bg-[#f6ead2] px-4 py-2.5 text-left text-sm"
            >
              Ya está apuntado como <b>«{suggestion}»</b>. Toca para escribirlo igual y que se sumen.
            </button>
          )}
          {pick && (
            <IconPicker
              value={theIcon}
              onPick={e => {
                setIcon(e)
                setPick(false)
              }}
            />
          )}
          {kind !== 'task' && !answered && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{kind === 'common' ? 'Cantidad total' : 'Cantidad'}</span>
                <div className="flex items-center gap-2">
                  <RoundBtn
                    label="Menos"
                    onClick={() => setF({ ...f, quantity: Math.max(f.quantity > 1 ? 1 : 0.5, f.quantity - 1) })}
                  >
                    <Minus size={18} />
                  </RoundBtn>
                  <input
                    aria-label="Cantidad"
                    inputMode="decimal"
                    className="campo !w-20 text-center font-bold"
                    value={String(f.quantity).replace('.', ',')}
                    onChange={e => {
                      const n = Number(e.target.value.replace(',', '.'))
                      if (!Number.isNaN(n) && n <= 99999) setF({ ...f, quantity: n })
                    }}
                  />
                  <RoundBtn label="Más" red onClick={() => setF({ ...f, quantity: Math.floor(f.quantity) + 1 })}>
                    <Plus size={18} />
                  </RoundBtn>
                </div>
              </div>
              <Field label="Unidad">
                <input
                  className="campo"
                  list="unidades"
                  value={f.unit}
                  maxLength={20}
                  placeholder="ud, botella, lata, g, kg…"
                  onChange={e => setF({ ...f, unit: e.target.value })}
                />
                <UnitList />
              </Field>
            </>
          )}
          {kind === 'common' && (
            <>
              <Field label="Descripción (opcional)">
                <input
                  className="campo"
                  value={f.description}
                  maxLength={500}
                  placeholder="Para qué es, cómo lo queremos…"
                  onChange={e => setF({ ...f, description: e.target.value })}
                />
              </Field>
              {!item && <ParticipantPicker value={joined} onChange={setJoined} />}
            </>
          )}
          {(kind === 'product' || kind === 'common') && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Marca (opcional)">
                <input
                  className="campo"
                  value={f.brand}
                  maxLength={60}
                  placeholder="La que quieres"
                  onChange={e => setF({ ...f, brand: e.target.value })}
                />
              </Field>
              <Field label="También vale">
                <input
                  className="campo"
                  value={f.brand_alternatives}
                  maxLength={200}
                  placeholder="Otras marcas"
                  disabled={!f.brand.trim()}
                  onChange={e => setF({ ...f, brand_alternatives: e.target.value })}
                />
              </Field>
            </div>
          )}
          {kind === 'bring' && (
            <>
              <div role="group" aria-label="¿Lo pueden utilizar otras personas?">
                <span className="mb-2 block text-sm font-semibold">¿Lo pueden utilizar otras personas?</span>
                <div className="space-y-2">
                  {(
                    [
                      [true, 'Sí, se puede compartir'],
                      [false, 'No, es de uso personal'],
                    ] as const
                  ).map(([v, t]) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={f.shareable === v}
                      onClick={() => setF({ ...f, shareable: v, visibility: v ? 'grupo' : f.visibility })}
                      className={`flex min-h-12 w-full items-center justify-center rounded-full px-4 text-sm font-semibold ${f.shareable === v ? 'bg-granate text-white shadow-boton' : 'bg-arena'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              {!item && (
                <Field label="Cómo va">
                  <select
                    className="campo"
                    value={f.status === 'pendiente' ? 'llevare' : f.status}
                    onChange={e => setF({ ...f, status: e.target.value as Item['status'] })}
                  >
                    <option value="llevare">Lo llevaré</option>
                    <option value="confirmado">Confirmado</option>
                    <option value="preparado">Preparado</option>
                    <option value="llevado">Ya lo he llevado</option>
                    <option value="disponible">Disponible en el apartamento</option>
                  </select>
                </Field>
              )}
              <Field label="Marca o modelo (opcional)">
                <input
                  className="campo"
                  value={f.brand}
                  maxLength={60}
                  onChange={e => setF({ ...f, brand: e.target.value })}
                />
              </Field>
            </>
          )}
          {kind === 'task' &&
            (who.admin ? (
              <Field label="Quién la hace">
                <select
                  className="campo"
                  value={f.assigned_to ?? ''}
                  onChange={e => setF({ ...f, assigned_to: e.target.value || null })}
                >
                  <option value="">Sin asignar</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null)}
          {(kind === 'bring' || kind === 'task') && (
            <Field label="Notas">
              <textarea
                className="campo"
                rows={2}
                maxLength={1000}
                value={f.notes}
                onChange={e => setF({ ...f, notes: e.target.value })}
              />
            </Field>
          )}
          {!more ? (
            <button type="button" className="min-h-11 text-sm font-semibold text-granate" onClick={() => setMore(true)}>
              Más detalles
            </button>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Categoría">
                  <select
                    className="campo"
                    value={theCat}
                    onChange={e => {
                      setCat(e.target.value)
                      if (!auto.known && !icon) setIcon(category(e.target.value).icon)
                    }}
                  >
                    {CATEGORIES.map(c => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Lista">
                  <select className="campo" value={target} onChange={e => setTarget(e.target.value)}>
                    {!item && <option value="">Según la categoría</option>}
                    {lists
                      .filter(l => !l.archived_at || l.id === target)
                      .sort((a, b) => a.sort_order - b.sort_order)
                      .map(l => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                  </select>
                </Field>
              </div>
              {(kind === 'product' || kind === 'common') && (
                <>
                  {kind === 'product' && (
                    <Field label="Descripción (opcional)">
                      <input
                        className="campo"
                        value={f.description}
                        maxLength={500}
                        onChange={e => setF({ ...f, description: e.target.value })}
                      />
                    </Field>
                  )}
                  <Field label="Notas">
                    <textarea
                      className="campo"
                      rows={2}
                      maxLength={1000}
                      value={f.notes}
                      placeholder="Tamaño, dónde comprarlo…"
                      onChange={e => setF({ ...f, notes: e.target.value })}
                    />
                  </Field>
                  <Field label="Precio estimado (€)">
                    <input
                      className="campo"
                      inputMode="decimal"
                      value={f.price_estimate}
                      placeholder="0,00"
                      onChange={e => setF({ ...f, price_estimate: e.target.value.replace(/[^\d.,]/g, '') })}
                    />
                  </Field>
                </>
              )}
              {kind === 'bring' && (
                <Field label="Dónde estará (opcional)">
                  <input
                    className="campo"
                    maxLength={80}
                    value={f.location}
                    placeholder="Mi maleta azul, la cocina…"
                    onChange={e => setF({ ...f, location: e.target.value })}
                  />
                </Field>
              )}
              {who.admin && item && f.owner_id && (
                <Field label="De quién es">
                  <select className="campo" value={f.owner_id} onChange={e => setF({ ...f, owner_id: e.target.value })}>
                    {members.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.display_name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <div className="tarjeta px-4">
                <Toggle
                  on={f.priority === 'alta'}
                  onChange={v => setF({ ...f, priority: v ? 'alta' : 'normal' })}
                  label="Prioritario"
                  hint="Aparecerá el primero."
                />
                {kind !== 'common' && (!item || item.owner_id === me.id) && (
                  <Toggle
                    on={f.visibility === 'privado'}
                    onChange={v =>
                      setF({ ...f, visibility: v ? 'privado' : 'grupo', shareable: v ? false : f.shareable })
                    }
                    label="Solo lo veo yo"
                    hint="No aparece en las listas del grupo."
                  />
                )}
              </div>
            </>
          )}
          {panel && <div className="border-t border-borde pt-4">{panel}</div>}
          <button type="submit" className="sr-only" tabIndex={-1}>
            Guardar
          </button>
        </form>
      )}
    </Sheet>
  )
}
/** Botón flotante «+», encima de la barra de navegación. */
export function AddFab() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label="Añadir"
        onClick={() => setOpen(true)}
        className="no-imprimir pulsar fixed right-4 bottom-[calc(80px+env(safe-area-inset-bottom))] z-30 grid size-[60px] place-items-center rounded-full bg-granate text-white shadow-[0_12px_28px_-8px_rgb(143_16_39/.7)] lg:right-10 lg:bottom-10"
      >
        <Plus size={28} strokeWidth={2.6} />
      </button>
      <ItemSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}
export const sortItems = (a: Item, b: Item) =>
  Number(a.completed) - Number(b.completed) ||
  (a.completed
    ? (b.completed_at ?? '').localeCompare(a.completed_at ?? '')
    : Number(b.priority === 'alta') - Number(a.priority === 'alta') || a.sort_order - b.sort_order)
export const progress = (items: Item[]) => ({ done: items.filter(i => i.completed).length, total: items.length })
/** Lista de destino para un tipo de producto; si no existe, la crea. */
export function useTargetList() {
  const { eventId, me } = usePlan(),
    lists = useRows('lists')
  return async (cat: string): Promise<List> => {
    const c = category(cat),
      found = lists.filter(l => !l.archived_at && l.category === cat).sort((a, b) => a.sort_order - b.sort_order)[0]
    if (found) return found
    const l: List = {
      id: crypto.randomUUID(),
      event_id: eventId,
      name: cat === 'comida' ? 'Compra de comida' : c.label,
      description: '',
      category: cat,
      icon: c.icon,
      created_by: me.id,
      sort_order: lists.length,
      archived_at: null,
    }
    await insert('lists', l)
    return l
  }
}
/** Añade varios productos sin duplicar los que ya están pendientes en esa lista. */
export function useAddMany() {
  const { eventId, me } = usePlan(),
    items = useRows('items'),
    target = useTargetList()
  return async (
    cat: string,
    list: { name: string; icon?: string; quantity?: number; unit?: string; category?: string }[],
  ) => {
    const l = await target(cat),
      have = items.filter(i => i.list_id === l.id && !i.completed)
    const add = list.filter(x => !have.some(h => norm(h.name) === norm(x.name)))
    await insert(
      'items',
      add.map((x, n) =>
        newItem({
          event_id: eventId,
          list_id: l.id,
          created_by: me.id,
          sort_order: Date.now() + n,
          name: x.name,
          category: x.category ?? cat,
          icon: x.icon ?? guess(x.name, cat).icon,
          quantity: x.quantity ?? 1,
          unit: x.unit ?? '',
        }),
      ),
    )
    return { list: l, added: add.length, skipped: list.length - add.length }
  }
}
