import { supabase } from './supabase'
import { db, getMeta, onLocalChange, overlay, rows, setMeta, type Op } from './db'
import { SYNC_TABLES, type TableName } from './types'

export type SyncState = 'local' | 'sincronizado' | 'sincronizando' | 'sin-conexion' | 'error'
type Snapshot = { state: SyncState; people: string[] }
let snap: Snapshot = { state: 'local', people: [] }
const subs = new Set<() => void>()
/** Cambios que el servidor no ha aceptado: se avisa en pantalla y se recupera lo que de verdad hay guardado. */
let rejected: (message: string) => void = () => {}
export const onRejected = (f: (message: string) => void) => {
  rejected = f
}
export const syncStore = {
  get: () => snap,
  subscribe: (f: () => void) => {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}
const set = (p: Partial<Snapshot>) => {
  snap = { ...snap, ...p }
  subs.forEach(f => f())
}

type Err = { message: string; code?: string; status?: number; statusCode?: string | number }
/** ¿Tiene sentido reintentar? Red, sesión caducada y límites sí; permisos o datos inválidos no. */
export function isTransient(e: Err, status?: number) {
  const s = status || Number(e.status ?? e.statusCode ?? 0)
  if (s === 0 || s === 401 || s === 408 || s === 429 || s >= 500) return !(e.code && /^(22|23|42)/.test(e.code))
  return false
}
/** Agrupa inserciones seguidas de la misma tabla para enviarlas en una sola petición. */
export function batches(ops: Op[], size = 200): Op[][] {
  const out: Op[][] = []
  for (const o of ops) {
    const last = out[out.length - 1]
    if (last && o.kind === 'insert' && last[0].kind === 'insert' && last[0].table === o.table && last.length < size)
      last.push(o)
    else out.push([o])
  }
  return out
}
async function send(group: Op[]): Promise<{ error: Err | null; status?: number; rows?: { id: string }[] }> {
  const o = group[0],
    sb = supabase!
  if (o.kind === 'create_event') {
    const r = await sb.rpc('create_event', { p_event: o.data.event, p_member: o.data.member })
    return { error: r.error, status: r.status }
  }
  if (o.kind === 'upload') {
    const b = await db.blobs.get(o.row)
    if (!b) return { error: null }
    const r = await sb.storage
      .from('fiesta')
      .upload(o.row, b.blob, { contentType: b.blob.type || 'image/jpeg', cacheControl: '31536000' })
    if (r.error && /exists|duplicate/i.test(r.error.message)) return { error: null }
    return { error: r.error as Err | null }
  }
  if (o.kind === 'insert') {
    // En respuestas y participantes el identificador es «producto:persona»: si ya existía desde otro móvil, se actualiza
    const r = await sb
      .from(o.table)
      .upsert(
        group.map(g => g.data),
        { onConflict: 'id', ignoreDuplicates: !['responses', 'purchase_members'].includes(o.table) },
      )
      .select()
    return { error: r.error, status: r.status, rows: r.data ?? [] }
  }
  const r = await sb.from(o.table).update(o.data).eq('id', o.row).select()
  return { error: r.error, status: r.status, rows: r.data ?? [] }
}
export async function applyServer(table: TableName, incoming: { id: string; updated_at?: string }[]) {
  if (!incoming.length) return
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    const pending = await db.outbox
      .where('row')
      .anyOf(incoming.map(r => r.id))
      .toArray()
    const cur = (await rows(table).bulkGet(incoming.map(r => r.id))) as ({ updated_at?: string } | undefined)[]
    const fresh = incoming.filter(
      (r, i) => !(cur[i]?.updated_at && r.updated_at && new Date(cur[i]!.updated_at!) > new Date(r.updated_at)),
    )
    await rows(table).bulkPut(fresh.map(r => overlay(r, pending)) as never[])
  })
}
async function refuse(o: Op, message: string) {
  await db.outbox.update(o.seq!, { failed: message })
  // Lo que el servidor no tiene no se deja como si estuviera guardado
  if (o.table !== 'storage' && o.kind !== 'create_event') await rows(o.table).delete(o.row)
  rejected(message)
}
async function push(): Promise<boolean> {
  for (;;) {
    const ops = (await db.outbox.orderBy('seq').limit(400).toArray()).filter(o => !o.failed)
    if (!ops.length) return true
    for (const g of batches(ops)) {
      const { error, status, rows: back } = await send(g)
      if (error) {
        if (isTransient(error, status)) return false
        if (g.length > 1) {
          // aislar el registro problemático sin bloquear a los demás
          for (const o of g) {
            const r = await send([o])
            if (r.error && isTransient(r.error, r.status)) return false
            if (r.error) await refuse(o, r.error.message)
            else await db.outbox.delete(o.seq!)
          }
        } else await refuse(g[0], error.message)
        continue
      }
      // Una actualización que no toca ninguna fila es un rechazo de los permisos, no un éxito
      if (g[0].kind === 'update' && back && !back.length) {
        await refuse(g[0], 'No tienes permiso para hacer ese cambio.')
        continue
      }
      await db.outbox.bulkDelete(g.map(o => o.seq!))
      if (back && g[0].table !== 'storage') await applyServer(g[0].table, back)
    }
  }
}
async function pull(event: string): Promise<boolean> {
  const sb = supabase!
  const results = await Promise.all(
    SYNC_TABLES.map(async t => {
      const all: { id: string }[] = []
      for (let from = 0; ; from += 1000) {
        let q = sb
          .from(t)
          .select('*')
          .eq(t === 'events' ? 'id' : 'event_id', event)
        q =
          t === 'activity'
            ? q.order('created_at', { ascending: false }).limit(80)
            : q.order('id').range(from, from + 999)
        const r = await q
        if (r.error) return { t, error: r.error, all }
        all.push(...r.data)
        if (t === 'activity' || r.data.length < 1000) return { t, error: null, all }
      }
    }),
  )
  if (results.some(r => r.error)) return false
  const revoked = results.find(r => r.t === 'members')!.all.length === 0
  await setMeta('revoked:' + event, revoked)
  if (!revoked) {
    for (const r of results) await applyServer(r.t, r.all)
    await sb.rpc('seen', { p_event: event }).then(
      () => {},
      () => {},
    )
  }
  return true
}

/** Un turno por navegador, para no enviar dos veces lo mismo. Una pestaña congelada en segundo plano no lo suelta nunca:
    pasado un rato se le quita, porque repetir un envío no duplica nada y quedarse sin ver los cambios sí hace daño. */
const PATIENCE = 15_000,
  STUCK = 120_000
async function turn<T>(job: () => Promise<T>): Promise<T> {
  if (!navigator.locks) return job()
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), PATIENCE)
  let mine = false
  try {
    return await navigator.locks.request('nochevieja-sync', { signal: c.signal }, () => {
      mine = true
      clearTimeout(t)
      return job()
    })
  } catch (e) {
    if (mine || !c.signal.aborted) throw e
    return navigator.locks.request('nochevieja-sync', { steal: true }, () => job())
  } finally {
    clearTimeout(t)
  }
}

let running: Promise<void> | null = null,
  since = 0,
  again = false,
  retry: ReturnType<typeof setTimeout> | undefined,
  wait = 2000,
  leaving = false
/** Antes de cerrar la sesión: no empieza nada nuevo y se deja terminar lo que ya iba camino del servidor. */
export async function quiesce() {
  leaving = true
  clearTimeout(retry)
  stopListening()
  await Promise.race([running, new Promise(r => setTimeout(r, 4000))])
}
export function sync(): Promise<void> {
  if (leaving) return Promise.resolve()
  // Una pasada que no termina (el móvil cortó algo a medias) no puede bloquear las siguientes
  if (running && Date.now() - since < STUCK) {
    again = true
    return running
  }
  since = Date.now()
  const run: Promise<void> = (async () => {
    clearTimeout(retry)
    const event = await getMeta<string>('event')
    const session = supabase ? (await supabase.auth.getSession()).data.session : null
    if (!event || !session) {
      set({ state: 'local' })
      return
    }
    if (!navigator.onLine) {
      set({ state: 'sin-conexion' })
      return
    }
    set({ state: 'sincronizando' })
    const job = async () => (await push()) && (await pull(event))
    let ok = false
    try {
      ok = await turn(job)
    } catch {
      ok = false
    }
    if (ok) {
      wait = 2000
      set({ state: 'sincronizado' })
      if (!leaving) void listen(event)
    } else {
      set({ state: navigator.onLine ? 'error' : 'sin-conexion' })
      retry = setTimeout(sync, wait)
      wait = Math.min(wait * 2, 60000)
    }
  })().finally(() => {
    if (running !== run) return
    running = null
    if (again) {
      again = false
      void sync()
    }
  })
  return (running = run)
}

let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null,
  listening = ''
async function listen(event: string) {
  if (listening === event || !supabase) return
  if (channel) void supabase.removeChannel(channel)
  listening = event
  const me = await getMeta<string>('member:' + event)
  await supabase.realtime.setAuth()
  let c = supabase.channel('evento:' + event, { config: { private: true, presence: { key: me ?? 'x' } } })
  for (const t of SYNC_TABLES)
    c = c.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: t, filter: `${t === 'events' ? 'id' : 'event_id'}=eq.${event}` },
      p => {
        if (p.new && 'id' in p.new) void applyServer(t, [p.new as { id: string }])
      },
    )
  let first = true
  channel = c
    .on('presence', { event: 'sync' }, () => set({ people: Object.keys(c.presenceState()) }))
    .subscribe(s => {
      if (s === 'SUBSCRIBED') {
        void c.track({ at: Date.now() })
        void sync()
        first = false
      } else if (!first || s === 'CHANNEL_ERROR') set({ people: [] })
    })
}
export function stopListening() {
  if (channel && supabase) void supabase.removeChannel(channel)
  channel = null
  listening = ''
  set({ people: [], state: 'local' })
}

let started = false
export function startSync() {
  if (started) return
  started = true
  let t: ReturnType<typeof setTimeout>
  onLocalChange(() => {
    clearTimeout(t)
    t = setTimeout(sync, 250)
  })
  addEventListener('online', () => {
    wait = 2000
    void sync()
  })
  addEventListener('offline', () => set({ state: 'sin-conexion' }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sync()
  })
  setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) void sync()
  }, 45_000)
  supabase?.auth.onAuthStateChange(e => {
    if (e === 'SIGNED_IN' || e === 'TOKEN_REFRESHED') setTimeout(sync, 0)
  })
  void sync()
}
