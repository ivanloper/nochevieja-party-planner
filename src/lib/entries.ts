// Reglas de las aportaciones: agrupar la compra, descontar lo que otros llevan y saber qué puede tocar cada quien.
// Son el reflejo en el móvil de lo que la base de datos impone (supabase/migrations).
import type { Coverage, EntryType, Item, Purchase, PurchaseMember, Response, Status } from './types'

export const TYPE_LABEL: Record<EntryType, string> = {
  product: 'Producto',
  bring: 'Yo lo llevo',
  common: 'Compra común',
  task: 'Tarea',
}
export const STATUS_LABEL: Record<Status, string> = {
  llevare: 'Lo llevaré',
  confirmado: 'Confirmado',
  preparado: 'Preparado',
  llevado: 'Ya lo he llevado',
  disponible: 'Disponible en el apartamento',
  pendiente: 'Pendiente',
  asignado: 'Alguien se encarga',
  en_compra: 'En proceso de compra',
  parcial: 'Parcialmente comprada',
  comprado: 'Comprada',
  recibido: 'Recibida',
  hecho: 'Hecho',
}
/** Lo que tiene una aportación recién creada. */
export const ENTRY_DEFAULTS = {
  entry_type: 'product' as const,
  owner_id: null,
  description: '',
  brand: '',
  brand_alternatives: '',
  shareable: false,
  visibility: 'grupo' as const,
  status: 'pendiente' as const,
  bought_quantity: 0,
  bought_brand: '',
  location: '',
  price_estimate: null,
  paid_by: null,
}
export const statusesFor = (t: EntryType): Status[] =>
  t === 'bring'
    ? ['llevare', 'confirmado', 'preparado', 'llevado', 'disponible']
    : t === 'task'
      ? ['pendiente', 'hecho']
      : ['pendiente', 'asignado', 'en_compra', 'parcial', 'comprado', 'recibido']
export const statusLabel = (i: Pick<Item, 'status'>) => STATUS_LABEL[i.status]
/** Igual que private.unit_key en la base de datos. */
export function unitKey(u: string): string {
  const x = (u ?? '').trim().toLowerCase().replace(/\.+$/, '')
  if (['', 'u', 'ud', 'uds', 'unidad', 'unidades'].includes(x)) return 'ud'
  if (['kilo', 'kilos', 'kgs'].includes(x)) return 'kg'
  if (['litro', 'litros'].includes(x)) return 'l'
  if (['gramo', 'gramos', 'gr'].includes(x)) return 'g'
  return x.replace(/s$/, '')
}
export const fmtAmount = (q: number, unit: string) => {
  const n = q.toLocaleString('es-ES', { maximumFractionDigits: 3, useGrouping: false }),
    u = unitKey(unit)
  if (u === 'ud') return `${n} ud`
  return `${n} ${['kg', 'g', 'l', 'ml', 'cl'].includes(u) || q === 1 ? u : u + 's'}`
}
/** Mismo producto: sin mayúsculas, acentos, espacios de más ni plurales sencillos. La puntuación cuenta. */
export const productKey = (name: string) =>
  (name ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map(w =>
      w.length > 3
        ? w
            .replace(/ces$/, 'z')
            .replace(/([aeiou])s$/, '$1')
            .replace(/([lnrdz])es$/, '$1')
        : w,
    )
    .join(' ')
/** Parecidos que solo se diferencian en guiones, puntos o espacios: se sugieren, no se funden. */
export const similarKey = (name: string) => productKey(name).replace(/[^a-z0-9]/g, '')
export function suggestName(name: string, items: Item[]): string | null {
  const key = similarKey(name)
  if (!key) return null
  const same = items.filter(i => !i.deleted_at && similarKey(i.name) === key)
  return same.some(i => productKey(i.name) === productKey(name)) ? null : (same[0]?.name ?? null)
}

/** Todo lo que hace falta para saber cómo va la compra. */
export type Facts = { items: Item[]; responses: Response[]; purchases: Purchase[]; coverage: Coverage[] }
export const facts = (items: Item[], o: Partial<Facts> = {}): Facts => ({
  responses: [],
  purchases: [],
  coverage: [],
  ...o,
  items,
})

const live = <T extends { deleted_at?: string | null }>(a: T[]) => a.filter(x => !x.deleted_at)
export const coveredFor = (want: string, c: Coverage[]) =>
  live(c)
    .filter(x => x.want_id === want)
    .reduce((s, x) => s + x.quantity, 0)
export const usedOf = (supply: string, c: Coverage[]) =>
  live(c)
    .filter(x => x.supply_id === supply)
    .reduce((s, x) => s + x.quantity, 0)
const round = (n: number) => Math.round(n * 1000) / 1000
const sum = <T>(a: T[], f: (t: T) => number) => round(a.reduce((s, x) => s + f(x), 0))
const bucket = <T>(a: T[], key: (t: T) => string) =>
  a.reduce((m, t) => m.set(key(t), [...(m.get(key(t)) ?? []), t]), new Map<string, T[]>())
export const availableOf = (i: Item, c: Coverage[]) => round(Math.max(0, i.quantity - usedOf(i.id, c)))
export const isShop = (i: Item) => i.entry_type === 'product' || i.entry_type === 'common'
/** Entra en la compra del grupo: el catálogo y las compras comunes, nunca lo privado. */
export const isShopping = (i: Item) => isShop(i) && !i.deleted_at && i.visibility === 'grupo'

export const responsesOf = (item: string, responses: Response[]) => live(responses).filter(r => r.item_id === item)
export const responseOf = (item: string, member: string, responses: Response[]) =>
  responsesOf(item, responses).find(r => r.member_id === member)

/** Cada petición concreta: quién, cuánto y de qué marca. Sin ningún «Lo quiero», vale la de quien lo añadió. */
export type Demand = {
  item: Item
  member: string | null
  quantity: number
  unit: string
  brand: string
  alternatives: string
}
export function demandsOf(item: Item, responses: Response[]): Demand[] {
  const wanted =
    item.entry_type === 'product' ? responsesOf(item.id, responses).filter(r => r.response === 'quiero') : []
  if (wanted.length)
    return wanted.map(r => ({
      item,
      member: r.member_id,
      quantity: r.quantity,
      unit: unitKey(r.unit),
      brand: r.brand || item.brand,
      alternatives: r.alternatives || item.brand_alternatives,
    }))
  return [
    {
      item,
      member: item.owner_id,
      quantity: item.quantity,
      unit: unitKey(item.unit),
      brand: item.brand,
      alternatives: item.brand_alternatives,
    },
  ]
}
export type Need = { unit: string; requested: number; covered: number; bought: number; pending: number }
/** Lo pedido, lo cubierto y lo comprado de un producto, unidad por unidad: nunca se suman unidades distintas. */
export function needsOf(item: Item, f: Facts): Need[] {
  const demands = demandsOf(item, f.responses),
    bought = live(f.purchases).filter(p => p.item_id === item.id),
    cover = live(f.coverage).filter(c => c.want_id === item.id)
  const supplyUnit = (id: string) => unitKey(f.items.find(i => i.id === id)?.unit ?? item.unit)
  return [...new Set(demands.map(d => d.unit))].map(unit => {
    const requested = sum(
        demands.filter(d => d.unit === unit),
        d => d.quantity,
      ),
      covered = sum(
        cover.filter(c => supplyUnit(c.supply_id) === unit),
        c => c.quantity,
      ),
      got = sum(
        bought.filter(p => unitKey(p.unit) === unit),
        p => p.quantity,
      )
    return { unit, requested, covered, bought: got, pending: round(Math.max(0, requested - covered - got)) }
  })
}
export const pendingOf = (item: Item, f: Facts) => sum(needsOf(item, f), n => n.pending)

/** Igual que private.refresh_item: el estado de una compra se deduce de sus registros. */
export function derive(item: Item, f: Facts): Item {
  if (!isShop(item)) return item
  const mine = live(f.purchases)
    .filter(p => p.item_id === item.id)
    .sort((a, b) => b.bought_at.localeCompare(a.bought_at))
  const full = needsOf(item, f).every(n => n.bought + n.covered >= n.requested)
  const status: Status =
    mine.length && full
      ? mine.every(p => p.delivered_at)
        ? 'recibido'
        : 'comprado'
      : mine.length
        ? 'parcial'
        : !item.assigned_to
          ? 'pendiente'
          : item.status === 'en_compra'
            ? 'en_compra'
            : 'asignado'
  const completed = status === 'comprado' || status === 'recibido',
    paid = mine.filter(p => p.price != null)
  return {
    ...item,
    status,
    completed,
    completed_by: completed ? mine[0].member_id : null,
    completed_at: completed ? mine[0].bought_at : null,
    bought_quantity: sum(mine, p => p.quantity),
    bought_brand: mine.find(p => p.brand)?.brand ?? '',
    price: paid.length ? Math.round(sum(paid, p => p.price!) * 100) / 100 : null,
    paid_by: paid[0]?.member_id ?? null,
    receipt_id: mine.find(p => p.receipt_id)?.receipt_id ?? null,
  }
}

export type Variant = { brand: string; requested: number; demands: Demand[] }
export type Group = {
  key: string
  name: string
  icon: string
  category: string
  unit: string
  priority: boolean
  requested: number
  covered: number
  bought: number
  pending: number
  items: Item[]
  demands: Demand[]
  variants: Variant[]
  buyers: string[]
}
const mode = (a: string[]) =>
  [...new Set(a)].sort(
    (x, y) =>
      a.filter(v => v === y).length - a.filter(v => v === x).length ||
      Number(/^[a-záéíóúñ]/.test(x)) - Number(/^[a-záéíóúñ]/.test(y)),
  )[0] ?? ''
const asked = (g: Group) => g.demands.some(d => d.member && d.item.entry_type === 'product')
/** Lista de la compra del grupo: un bloque por producto y unidad, con una línea por marca y quién pide cada cosa. */
export function consolidate(f: Facts): Group[] {
  const demands = f.items.filter(isShopping).flatMap(i => demandsOf(i, f.responses))
  return [...bucket(demands, d => productKey(d.item.name) + '|' + d.unit)]
    .map(([key, list]) => {
      const unit = list[0].unit,
        items = [...new Set(list.map(d => d.item))],
        needs = items.flatMap(i => needsOf(i, f).filter(n => n.unit === unit))
      const variants = [...bucket(list, d => similarKey(d.brand))]
        .map(([, l]) => ({ brand: mode(l.map(d => d.brand.trim())), requested: sum(l, d => d.quantity), demands: l }))
        .sort((a, b) => b.requested - a.requested)
      return {
        key,
        name: mode(items.map(i => i.name.trim())),
        icon: items[0].icon,
        category: items[0].category,
        unit,
        priority: items.some(i => i.priority === 'alta'),
        requested: sum(needs, n => n.requested),
        covered: sum(needs, n => n.covered),
        bought: sum(needs, n => n.bought),
        pending: sum(needs, n => n.pending),
        items,
        demands: list,
        variants,
        buyers: [...new Set(items.flatMap(i => (i.assigned_to ? [i.assigned_to] : [])))],
      }
    })
    .sort(
      (a, b) =>
        Number(b.pending > 0) - Number(a.pending > 0) ||
        Number(b.priority) - Number(a.priority) ||
        Number(asked(b)) - Number(asked(a)) ||
        a.name.localeCompare(b.name, 'es'),
    )
}
export function similarGroups(groups: Group[]): [Group, Group][] {
  const out: [Group, Group][] = []
  for (let i = 0; i < groups.length; i++)
    for (let j = i + 1; j < groups.length; j++)
      if (groups[i].unit === groups[j].unit && similarKey(groups[i].name) === similarKey(groups[j].name))
        out.push([groups[i], groups[j]])
  return out
}

/** ¿Le sirve la marca? Sin preferencia vale cualquiera; con ella, la pedida o una de las aceptadas. */
export function brandOk(brand: string, alternatives: string, supply: string): boolean {
  if (!brand.trim()) return true
  const accepted = [brand, ...alternatives.split(/[,;/]| o /)].map(similarKey).filter(Boolean)
  return accepted.includes(similarKey(supply)) || accepted.includes('cualquiera')
}
export const fits = (want: Demand, supply: Item) =>
  supply.entry_type === 'bring' &&
  supply.shareable &&
  !supply.deleted_at &&
  isShopping(want.item) &&
  similarKey(want.item.name) === similarKey(supply.name) &&
  want.unit === unitKey(supply.unit) &&
  brandOk(want.brand, want.alternatives, supply.brand)
export type Offer = { want: Item; supply: Item; quantity: number; members: (string | null)[] }
/** Qué se podría cubrir con lo que ya se lleva, sin usar dos veces la misma unidad. Siempre hay que confirmarlo. */
export function coverageOffers(f: Facts): Offer[] {
  const offers: Offer[] = [],
    left = new Map<string, number>()
  for (const supply of f.items.filter(i => i.entry_type === 'bring' && i.shareable && !i.deleted_at)) {
    let free = availableOf(supply, f.coverage)
    for (const want of f.items.filter(isShopping)) {
      const match = demandsOf(want, f.responses).filter(d => d.member !== supply.owner_id && fits(d, supply))
      if (!match.length || live(f.coverage).some(c => c.want_id === want.id && c.supply_id === supply.id)) continue
      const unit = unitKey(supply.unit),
        key = want.id + unit,
        pending = left.get(key) ?? needsOf(want, f).find(n => n.unit === unit)?.pending ?? 0
      const quantity = round(Math.min(free, pending))
      if (quantity <= 0) continue
      offers.push({ want, supply, quantity, members: match.map(d => d.member) })
      free = round(free - quantity)
      left.set(key, round(pending - quantity))
    }
  }
  return offers
}

export type Who = { id: string; admin: boolean }
const mine = (i: Item, w: Who) => i.owner_id === w.id
export const can = {
  edit: (i: Item, w: Who) => w.admin || mine(i, w),
  state: (i: Item, w: Who) =>
    w.admin ||
    mine(i, w) ||
    (i.entry_type === 'bring'
      ? false
      : i.entry_type === 'task'
        ? !i.owner_id || i.assigned_to === w.id
        : !i.assigned_to || i.assigned_to === w.id),
  take: (i: Item, w: Who) => isShop(i) && !i.completed && i.assigned_to !== w.id && (!i.assigned_to || w.admin),
  release: (i: Item, w: Who) => !!i.assigned_to && (i.assigned_to === w.id || w.admin),
}
/** Cambios que deja un nuevo estado en lo que se lleva y en las tareas. Las compras se registran aparte. */
export function patchState(i: Item, status: Status, who: Who): Partial<Item> {
  const completed = i.entry_type === 'bring' ? status === 'llevado' || status === 'disponible' : status === 'hecho'
  return {
    status,
    completed,
    completed_by: completed ? who.id : null,
    completed_at: completed ? new Date().toISOString() : null,
  }
}

export type Summary = {
  wants: number
  brings: number
  shareable: number
  tasks: number
  toBuy: number
  pendingTasks: number
  unconfirmed: number
  pending: number
  total: number
  done: number
  ready: boolean
}
/** Cómo va una persona. «Pendiente»: lo que aún le falta comprar, preparar o hacer. Recibe productos ya deducidos. */
export function summary(member: string, f: Facts): Summary {
  const items = live(f.items),
    own = items.filter(i => i.owner_id === member),
    assigned = items.filter(i => isShop(i) && i.assigned_to === member)
  const wanted = new Set(
    live(f.responses)
      .filter(r => r.member_id === member && r.response === 'quiero')
      .map(r => r.item_id),
  )
  const wants = items.filter(i => wanted.has(i.id)),
    brings = own.filter(i => i.entry_type === 'bring'),
    tasks = own.filter(i => i.entry_type === 'task')
  const waiting = wants.filter(i => !i.completed && !i.assigned_to && pendingOf(i, f) > 0)
  const toBuy = assigned.filter(i => !i.completed),
    unready = brings.filter(i => i.status === 'llevare' || i.status === 'confirmado'),
    open = tasks.filter(i => !i.completed)
  const counted = new Set([...wants, ...brings, ...tasks, ...assigned].map(i => i.id)),
    pending = waiting.length + toBuy.length + unready.length + open.length
  return {
    wants: wants.length,
    brings: brings.length,
    shareable: brings.filter(i => i.shareable).length,
    tasks: tasks.length,
    toBuy: toBuy.length,
    pendingTasks: open.length,
    unconfirmed: brings.filter(i => i.status === 'llevare').length,
    pending,
    total: counted.size,
    done: counted.size - pending,
    ready: counted.size > 0 && pending === 0,
  }
}

export type PurchaseState = 'Comprado' | 'Entregado' | 'Comprado parcialmente'
/** Lo que ha comprado una persona y lo que le queda por comprar. */
export function historyOf(member: string, f: Facts) {
  const by = new Map(live(f.items).map(i => [i.id, derive(i, f)]))
  const records = live(f.purchases)
    .filter(p => p.member_id === member && by.has(p.item_id))
    .sort((a, b) => b.bought_at.localeCompare(a.bought_at))
    .map(purchase => {
      const item = by.get(purchase.item_id)!
      const state: PurchaseState = purchase.delivered_at
        ? 'Entregado'
        : item.completed
          ? 'Comprado'
          : 'Comprado parcialmente'
      return { purchase, item, state }
    })
  return { records, pending: [...by.values()].filter(i => isShop(i) && i.assigned_to === member && !i.completed) }
}

/** Cuánto le toca a cada participante de una compra común: su cantidad, o lo que sobra a partes iguales. */
export function shareOf(item: Item, members: PurchaseMember[], member: string): number {
  const inside = live(members).filter(m => m.item_id === item.id && m.status === 'confirmado'),
    me = inside.find(m => m.member_id === member)
  if (!me) return 0
  if (me.quantity != null) return me.quantity
  const equal = inside.filter(m => m.quantity == null)
  return round(Math.max(0, item.quantity - sum(inside, m => m.quantity ?? 0)) / equal.length)
}

/** Cuentas: las compras comunes se reparten entre todos; lo que alguien pide para sí es suyo. */
export function expenses(f: Facts, people: number) {
  const items = new Map(live(f.items).map(i => [i.id, i])),
    paid: Record<string, number> = {},
    own: Record<string, number> = {}
  let spent = 0,
    shared = 0
  const add = (m: Record<string, number>, k: string, v: number) => {
    m[k] = Math.round(((m[k] ?? 0) + v) * 100) / 100
  }
  for (const p of live(f.purchases)) {
    const item = items.get(p.item_id)
    if (!item || p.price == null) continue
    spent += p.price
    add(paid, p.member_id, p.price)
    const asking =
      item.entry_type === 'product' ? responsesOf(item.id, f.responses).filter(r => r.response === 'quiero') : []
    if (!asking.length) shared += p.price
    else {
      const total = sum(asking, r => r.quantity)
      for (const r of asking) add(own, r.member_id, (p.price * r.quantity) / total)
    }
  }
  const cents = (n: number) => Math.round(n * 100) / 100
  return {
    spent: cents(spent),
    estimated: cents([...items.values()].reduce((s, i) => s + (i.price_estimate ?? 0), 0)),
    shared: cents(shared),
    perHead: cents(shared / Math.max(1, people)),
    paid,
    own,
  }
}

export function exportLines(groups: Group[], nameOf: (id?: string | null) => string): string[] {
  return groups.flatMap(g => [
    `${g.name} · pedido ${fmtAmount(g.requested, g.unit)}${g.covered ? ` · cubierto ${fmtAmount(g.covered, g.unit)}` : ''}${g.bought ? ` · comprado ${fmtAmount(g.bought, g.unit)}` : ''} · ${g.pending ? `Pendiente ${fmtAmount(g.pending, g.unit)}` : 'Completo'}${g.buyers.length ? ` · compra ${g.buyers.map(b => nameOf(b)).join(', ')}` : ''}`,
    ...g.demands.map(
      d =>
        `  - ${d.item.entry_type === 'common' || !d.member ? 'Para todos' : nameOf(d.member)}: ${fmtAmount(d.quantity, d.unit)}${d.brand ? ` ${d.brand}` : ''}${d.alternatives ? ` (o ${d.alternatives})` : ''}${d.item.bought_brand && d.item.bought_brand !== d.brand ? ` · comprado ${d.item.bought_brand}` : ''} · ${statusLabel(d.item)}`,
    ),
  ])
}
export const exportText = (title: string, groups: Group[], nameOf: (id?: string | null) => string) =>
  [title, '', ...exportLines(groups, nameOf)].join('\n')
