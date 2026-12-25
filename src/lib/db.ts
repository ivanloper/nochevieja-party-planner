import Dexie, { type Table } from 'dexie'
import { ENTRY_DEFAULTS } from './entries'
import { SYNC_TABLES, type TableName, type Tables } from './types'
export type Op = {
  seq?: number
  kind: 'create_event' | 'insert' | 'update' | 'upload'
  table: TableName | 'storage'
  row: string
  event_id: string
  data: Record<string, unknown>
  failed?: string
}
export type BlobRow = { path: string; blob: Blob; event_id: string }
class DB extends Dexie {
  outbox!: Table<Op, number>
  meta!: Table<{ key: string; value: unknown }, string>
  blobs!: Table<BlobRow, string>
  constructor() {
    super('nochevieja')
    const stores: Record<string, string> = { outbox: '++seq, row, event_id', meta: 'key', blobs: 'path, event_id' }
    for (const t of SYNC_TABLES) stores[t] = t === 'events' ? 'id' : 'id, event_id'
    // La 2 añadió cobertura y votaciones; la 3, respuestas, participantes y compras; la 4, looks y playlists. Dexie conserva lo que ya había
    const v4 = ['looks', 'playlists'],
      v3 = ['responses', 'purchase_members', 'purchases', ...v4],
      v2 = ['entry_coverage', 'polls', 'poll_votes', ...v3]
    const without = (l: string[]) => Object.fromEntries(Object.entries(stores).filter(([k]) => !l.includes(k)))
    this.version(1).stores(without(v2))
    this.version(2)
      .stores(without(v3))
      .upgrade(tx =>
        tx
          .table('items')
          .toCollection()
          .modify((i: Record<string, unknown>) => {
            for (const [k, v] of Object.entries({
              ...ENTRY_DEFAULTS,
              owner_id: i.created_by ?? null,
              status: i.completed ? 'comprado' : 'pendiente',
            }))
              if (i[k] === undefined) i[k] = v
          }),
      )
    this.version(3)
      .stores(without(v4))
      .upgrade(async tx => {
        const gone = (s: unknown) => s === 'no_disponible' || s === 'cancelado'
        await tx
          .table('items')
          .toCollection()
          .modify((i: Record<string, unknown>) => {
            if (i.entry_type === 'want') i.entry_type = 'product'
            if (gone(i.status)) i.status = i.assigned_to ? 'asignado' : 'pendiente'
            i.description ??= ''
          })
        // Lo que aún no se había enviado tampoco puede llevar valores que la base ya no admite
        const queued = tx.table('outbox').filter((o: Op) => o.table === 'items')
        await queued.modify((o: Op) => {
          if (o.data.entry_type === 'want') o.data.entry_type = 'product'
          if (gone(o.data.status)) delete o.data.status
        })
        await tx
          .table('outbox')
          .filter((o: Op) => o.table === 'items' && o.kind === 'update' && !Object.keys(o.data).length)
          .delete()
      })
    this.version(4).stores(stores) // looks y playlists del grupo
  }
}
export const db = new DB()
export const rows = <T extends TableName>(t: T) => db.table(t) as Table<Tables[T], string>

let kick: () => void = () => {}
export const onLocalChange = (f: () => void) => {
  kick = f
}
export const getMeta = async <T>(k: string) => (await db.meta.get(k))?.value as T | undefined
export const setMeta = (k: string, value: unknown) => db.meta.put({ key: k, value })

/** Guarda en el móvil y deja el cambio en cola, en una sola transacción: o las dos cosas o ninguna. */
export async function insert<T extends TableName>(table: T, data: Tables[T] | Tables[T][]) {
  const list = (Array.isArray(data) ? data : [data]) as (Tables[T] & { event_id?: string })[]
  if (!list.length) return
  const at = new Date().toISOString()
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await rows(table).bulkPut(list.map(r => ({ created_at: at, ...r })) as Tables[T][])
    await db.outbox.bulkAdd(
      list.map(r => ({
        kind: 'insert' as const,
        table,
        row: r.id,
        event_id: r.event_id ?? r.id,
        data: { ...r } as Record<string, unknown>,
      })),
    )
  })
  kick()
}
export async function update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) {
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    const cur = (await rows(table).get(id)) as (Tables[T] & { event_id?: string }) | undefined
    if (!cur) return
    await rows(table).put({ ...cur, ...patch })
    await db.outbox.add({ kind: 'update', table, row: id, event_id: cur.event_id ?? cur.id, data: { ...patch } })
  })
  kick()
}
/** Para lo que solo puede existir una vez (respuestas y participantes): lo crea, o actualiza y recupera el que ya había. */
export async function save<T extends 'responses' | 'purchase_members'>(table: T, data: Tables[T]) {
  const cur = await rows(table).get(data.id)
  if (!cur) return insert(table, { ...data, deleted_at: null })
  const patch = Object.fromEntries(
    Object.entries({ ...data, deleted_at: null }).filter(([k, v]) => (cur as Record<string, unknown>)[k] !== v),
  )
  if (Object.keys(patch).length) await update(table, data.id, patch as Partial<Tables[T]>)
}
/** Borrado lógico: el dato sigue en la base de datos y se puede recuperar con restore(). */
export const remove = (table: Exclude<TableName, 'events' | 'activity'>, id: string) =>
  update(table, id, { deleted_at: new Date().toISOString() } as never)
export const restore = (table: Exclude<TableName, 'events' | 'activity'>, id: string) =>
  update(table, id, { deleted_at: null } as never)

export async function saveImage(event_id: string, folder: 'fotos' | 'tickets' | 'avatares', blob: Blob) {
  const path = `${event_id}/${folder}/${crypto.randomUUID()}.jpg`
  await db.transaction('rw', db.blobs, db.outbox, async () => {
    await db.blobs.put({ path, blob, event_id })
    await db.outbox.add({ kind: 'upload', table: 'storage', row: path, event_id, data: {} })
  })
  kick()
  return path
}
/** Superpone los cambios locales aún sin enviar sobre lo que dice el servidor. */
export function overlay<R extends { id: string }>(server: R, pending: Op[]): R {
  return pending
    .filter(o => o.row === server.id && o.kind === 'update' && !o.failed)
    .reduce((r, o) => ({ ...r, ...o.data }), server)
}
