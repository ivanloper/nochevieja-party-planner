'use client'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import type { Session } from '@supabase/supabase-js'
import { BookOpen, House, ListChecks, Lightbulb, MapPin, Settings, Download, X } from 'lucide-react'
import { db, getMeta, rows, setMeta } from '@/lib/db'
import { onRejected, startSync, syncStore, type SyncState } from '@/lib/sync'
import { NoticeSync } from './bell'
import { useUnread } from '@/lib/avisos'
import { supabase } from '@/lib/supabase'
import { friendly, signOutHere } from '@/lib/plan'
import { calibrateClock } from '@/lib/time'
import { derive, facts } from '@/lib/entries'
import type {
  Coverage,
  EventRow,
  Item,
  Member,
  Purchase,
  PurchaseMember,
  Response,
  TableName,
  Tables,
} from '@/lib/types'
import { Avatar, Garland, Icon3D } from './ui'
import { MidnightAlarm } from './alarm'
import { Updates } from './updates'
import { Notices } from './notices'
import { DemoBar } from './demo-bar'
import { DEMO, seedDemo } from '@/lib/demo'
import { NEW_YEAR } from '@/party.config'

type Toast = { id: number; text: string; undo?: () => void; bad?: boolean }
type Ctx = {
  ready: boolean
  eventId?: string
  event?: EventRow
  me?: Member
  members: Member[]
  everyone: Member[]
  nameOf: (id?: string | null) => string
  session: Session | null
  toast: (text: string, o?: { undo?: () => void; bad?: boolean }) => void
  people: number
  canInstall: boolean
  install: () => Promise<void>
  calm: boolean
  setCalm: (v: boolean) => void
}
const C = createContext<Ctx>(null as never)
export const useApp = () => useContext(C)
/** Dentro del plan: las pantallas protegidas solo se pintan con evento y miembro cargados. */
export const usePlan = () => useContext(C) as Ctx & { eventId: string; event: EventRow; me: Member }
const NONE: never[] = []
function useStored<T extends TableName>(t: T | null): Tables[T][] {
  const { eventId } = useApp()
  return (useLiveQuery(
    () =>
      eventId && t
        ? rows(t)
            .where('event_id')
            .equals(eventId)
            .filter(r => !(r as { deleted_at?: string | null }).deleted_at)
            .toArray()
        : [],
    [eventId, t],
  ) ?? NONE) as Tables[T][]
}
type Shared = {
  items: Item[]
  responses: Response[]
  purchases: Purchase[]
  purchaseMembers: PurchaseMember[]
  coverage: Coverage[]
  unsaved: Map<string, 'error' | 'pendiente'>
}
const SharedData = createContext<Shared>({
  items: [],
  responses: [],
  purchases: [],
  purchaseMembers: [],
  coverage: [],
  unsaved: new Map(),
})
/** Filas del plan sin lo borrado. Los productos llegan con su estado de compra ya deducido. */
export function useRows<T extends TableName>(t: T): Tables[T][] {
  const shared = useContext(SharedData),
    stored = useStored(t === 'items' ? null : t)
  return (t === 'items' ? shared.items : stored) as Tables[T][]
}
/** Lo que necesita cada fila de la lista, consultado una sola vez para todas. */
export const useShared = () => useContext(SharedData)
function SharedProvider({ children }: { children: ReactNode }) {
  const stored = useStored('items'),
    responses = useStored('responses'),
    purchases = useStored('purchases'),
    purchaseMembers = useStored('purchase_members'),
    coverage = useStored('entry_coverage')
  const unsaved = useLiveQuery(
    // En la demo no hay a quién enviar nada: no se marca nada como pendiente
    async () =>
      new Map((DEMO ? [] : await db.outbox.toArray()).map(o => [o.row, o.failed ? 'error' : 'pendiente'] as const)),
  )
  const items = useMemo(() => {
    const f = facts(stored, { responses, purchases, coverage })
    return stored.map(i => derive(i, f))
  }, [stored, responses, purchases, coverage])
  const value = useMemo<Shared>(
    () => ({ items, responses, purchases, purchaseMembers, coverage, unsaved: unsaved ?? new Map() }),
    [items, responses, purchases, purchaseMembers, coverage, unsaved],
  )
  return <SharedData.Provider value={value}>{children}</SharedData.Provider>
}
export const useSync = () => useSyncExternalStore(syncStore.subscribe, syncStore.get, syncStore.get)
export const usePending = () =>
  useLiveQuery(async () => {
    const a = await db.outbox.toArray()
    return { waiting: a.filter(o => !o.failed).length, failed: a.filter(o => o.failed).length }
  }) ?? { waiting: 0, failed: 0 }

const OPEN = ['/bienvenida', '/entrar', '/registro', '/unirse', '/acceder', '/manual']
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
export function AppProvider({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter()
  const eventId = useLiveQuery(async () => (await getMeta<string>('event')) ?? null)
  const data = useLiveQuery(async () => {
    if (!eventId) return null
    const [event, all, mine, revoked] = await Promise.all([
      rows('events').get(eventId),
      rows('members').where('event_id').equals(eventId).toArray(),
      getMeta<string>('member:' + eventId),
      getMeta<boolean>('revoked:' + eventId),
    ])
    return { event, all, me: all.find(m => m.id === mine), revoked }
  }, [eventId])
  const [session, setSession] = useState<Session | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [installer, setInstaller] = useState<InstallEvent | null>(null)
  const [calm, setCalmState] = useState(false)
  const n = useRef(0),
    top = useRef<HTMLDivElement>(null)
  // Los avisos van en la capa superior para verse también sobre ventanas abiertas
  useEffect(() => {
    const e = top.current
    if (!e?.showPopover) return
    if (e.matches(':popover-open')) e.hidePopover()
    if (toasts.length) e.showPopover()
  }, [toasts])
  const toast = useCallback((text: string, o: { undo?: () => void; bad?: boolean } = {}) => {
    const id = ++n.current
    setToasts(t => [...t.slice(-1), { id, text, ...o }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), o.undo ? 6000 : 3400)
  }, [])
  useEffect(() => {
    onRejected(m => toast('No se ha guardado: ' + friendly(m), { bad: true }))
    startSync()
    void calibrateClock()
    void getMeta<boolean>('calma').then(v => setCalmState(!!v))
    supabase?.auth.getSession().then(r => setSession(r.data.session))
    const sub = supabase?.auth.onAuthStateChange((_, s) => setSession(s))
    const before = (e: Event) => {
      e.preventDefault()
      setInstaller(e as InstallEvent)
    }
    const done = () => setInstaller(null)
    addEventListener('beforeinstallprompt', before)
    addEventListener('appinstalled', done)
    return () => {
      sub?.data.subscription.unsubscribe()
      removeEventListener('beforeinstallprompt', before)
      removeEventListener('appinstalled', done)
    }
  }, [toast])
  useEffect(() => {
    document.documentElement.toggleAttribute('data-calma', calm)
  }, [calm])
  // El manual se puede leer sin haber entrado; dentro del plan lleva la barra de navegación
  const open =
    OPEN.some(p => path.startsWith(p)) && !(path.startsWith('/manual') && !!data?.event && !!data.me && !data.revoked)
  const loading = eventId === undefined || (!!eventId && data === undefined)
  const ok = !!data?.event && !!data.me
  useEffect(() => {
    if (loading || ok || open || eventId) return
    if (DEMO) void seedDemo()
    else router.replace('/bienvenida/')
  }, [loading, ok, open, eventId, router])
  const value = useMemo<Ctx>(() => {
    const everyone = data?.all ?? [],
      members = everyone.filter(m => !m.deleted_at)
    return {
      ready: ok,
      eventId: eventId ?? undefined,
      event: data?.event,
      me: data?.me,
      members,
      everyone,
      nameOf: id => everyone.find(m => m.id === id)?.display_name ?? 'Alguien',
      session,
      toast,
      people: data?.event?.guest_count ?? Math.max(1, members.length),
      canInstall: !!installer,
      install: async () => {
        await installer?.prompt()
        setInstaller(null)
      },
      calm,
      setCalm: v => {
        setCalmState(v)
        void setMeta('calma', v)
      },
    }
  }, [data, eventId, ok, session, toast, installer, calm])
  return (
    <C.Provider value={value}>
      {DEMO && <DemoBar />}
      {open ? (
        children
      ) : data?.revoked ? (
        <Revoked />
      ) : ok ? (
        <SharedProvider>
          <Shell>{children}</Shell>
        </SharedProvider>
      ) : (
        <Splash />
      )}
      {ok && <MidnightAlarm />}
      <Updates />
      <div
        ref={top}
        popover="manual"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-auto m-0 w-auto border-0 bg-transparent p-0 [&:not(:popover-open)]:hidden bottom-[calc(150px+env(safe-area-inset-bottom))] z-[80] flex flex-col items-center gap-2 px-5 lg:bottom-10"
      >
        {toasts.map(t => (
          <div
            key={t.id}
            className={`entrar pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-full px-5 text-[15px] font-medium text-white shadow-xl ${t.bad ? 'bg-vino' : 'bg-[#10152d]'}`}
          >
            <span className="py-2.5">{t.text}</span>
            {t.undo && (
              <button
                className="min-h-11 px-1 font-bold text-[#f3cf8f]"
                onClick={() => {
                  t.undo!()
                  setToasts(x => x.filter(y => y.id !== t.id))
                }}
              >
                Deshacer
              </button>
            )}
          </div>
        ))}
      </div>
    </C.Provider>
  )
}
const Splash = () => (
  <div className="grid min-h-dvh place-items-center">
    <div className="text-center">
      <img src="/bola.webp" alt="" width={170} className="balancea mx-auto" />
      <p className="mt-4 font-semibold text-gris">Encendiendo las luces…</p>
    </div>
  </div>
)
const Revoked = () => (
  <div className="grid min-h-dvh place-items-center px-6">
    <div className="tarjeta max-w-sm p-8 text-center">
      <Icon3D e="🔑" size={72} className="mx-auto" />
      <h1 className="mt-3 text-xl font-bold">Ya no tienes acceso a este plan</h1>
      <p className="mt-2 text-gris">
        Quien lo organiza ha retirado tu acceso. Si crees que es un error, habla con esa persona.
      </p>
      <button className="mt-5 min-h-12 font-semibold text-granate" onClick={() => void signOutHere()}>
        Borrar los datos de este móvil y volver
      </button>
    </div>
  </div>
)

const NAV = [
  ['/', 'Inicio', House],
  ['/listas/', 'Mis listas', ListChecks],
  ['/ideas/', 'Ideas', Lightbulb],
  ['/mapa/', 'Mapa', MapPin],
  ['/manual/', 'Manual', BookOpen],
  ['/ajustes/', 'Ajustes', Settings],
] as const
const GROUP: Record<string, string> = {
  '/avisos': '/',
  '/mi': '/listas/',
  '/participantes': '/listas/',
  '/votaciones': '/',
  '/actividad': '/',
  '/organizar': '/ajustes/',
  '/catalogo': '/listas/',
  '/compras': '/listas/',
  '/compra': '/listas/',
  '/tickets': '/listas/',
  '/menu': '/ideas/',
  '/alojamiento': '/mapa/',
  '/plan': '/',
  '/reloj': '/',
  '/juegos': '/',
  '/fotos': '/',
  '/mensajes': '/',
  '/buscar': '/',
  '/categoria': '/',
}
function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(),
    { me, event, canInstall, install } = usePlan()
  const g = Object.entries(GROUP).find(([p]) => path.startsWith(p))?.[1]
  const active = (h: string) => (g ? g === h : h === '/' ? path === '/' : path.startsWith(h.slice(0, -1)))
  const [hint, setHint] = useState(false),
    unread = useUnread()
  useEffect(() => {
    void getMeta('aviso-instalar').then(v => setHint(!v))
  }, [])
  const closeHint = () => {
    setHint(false)
    void setMeta('aviso-instalar', true)
  }
  return (
    <div className="lg:mx-auto lg:grid lg:max-w-[1280px] lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10 lg:px-8">
      <a
        href="#contenido"
        className="sr-only z-[99] rounded-full bg-granate px-5 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col py-6 lg:flex">
        <Link href="/" className="flex items-center gap-3 px-2">
          <img src="/bola.webp" alt="" width={52} />
          <span className="leading-tight">
            <b className="block text-lg tracking-tight">Nochevieja</b>
            <span className="font-semibold text-granate">{NEW_YEAR}</span>
          </span>
        </Link>
        <Garland className="mt-3 h-12" />
        <nav aria-label="Principal" className="mt-4 space-y-1.5">
          {NAV.map(([h, l, I]) => (
            <Link
              key={h}
              href={h}
              aria-current={active(h) ? 'page' : undefined}
              className={`flex min-h-13 items-center gap-3.5 rounded-full px-5 font-semibold transition-colors ${active(h) ? 'bg-granate text-white shadow-boton' : 'hover:bg-arena'}`}
            >
              <I size={21} />
              {l}
            </Link>
          ))}
        </nav>
        <img src="/muerdago.webp" alt="" width={150} className="balancea mx-auto mt-auto opacity-95" />
        <Link href="/avisos/" className="tarjeta mt-4 flex items-center gap-3 p-3 font-semibold">
          <Icon3D e="🔔" size={30} />
          Avisos
          {unread > 0 && <span className="ml-auto rounded-full bg-granate px-2 text-[13px] text-white">{unread}</span>}
        </Link>
        <Link href="/ajustes/" className="tarjeta mt-4 flex items-center gap-3 p-3">
          <Avatar a={me.avatar} size={42} />
          <span className="min-w-0 leading-tight">
            <b className="block truncate">{me.display_name}</b>
            <span className="block truncate text-sm text-gris">{event.name}</span>
          </span>
        </Link>
      </aside>
      <main
        id="contenido"
        key={path}
        className="pagina relative mx-auto w-full max-w-[640px] pb-[calc(168px+env(safe-area-inset-bottom))] lg:max-w-none lg:pb-16"
      >
        <SyncBadge />
        {children}
        <Notices />
        <NoticeSync />
      </main>
      {canInstall && hint && path === '/' && (
        <div className="no-imprimir fixed left-4 right-[88px] bottom-[calc(82px+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-full bg-[#10152d] py-2 pr-2 pl-4 text-white shadow-xl lg:left-auto lg:right-28 lg:bottom-10">
          <Download size={18} />
          <button
            className="min-h-11 flex-1 text-left text-sm font-semibold"
            onClick={() => {
              void install()
              closeHint()
            }}
          >
            Instalar aplicación
          </button>
          <button
            aria-label="No mostrar más"
            onClick={closeHint}
            className="grid size-11 place-items-center rounded-full"
          >
            <X size={18} />
          </button>
        </div>
      )}
      <nav
        aria-label="Principal"
        className="no-imprimir fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-0.5 border-t border-borde bg-white px-1.5 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden"
      >
        {NAV.map(([h, l, I]) => {
          const on = active(h)
          return (
            <Link
              key={h}
              href={h}
              aria-label={l}
              aria-current={on ? 'page' : undefined}
              className={`pulsar relative flex h-12 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold ${on ? 'bg-granate px-3 text-white shadow-boton' : 'min-w-11 text-tinta'}`}
            >
              <I size={21} strokeWidth={2} />
              {on && <span className="whitespace-nowrap">{l}</span>}
              {h === '/ajustes/' && unread > 0 && (
                <span
                  aria-hidden
                  className="absolute top-2 right-1 size-2.5 rounded-full bg-granate ring-2 ring-white"
                />
              )}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
const LABEL: Record<SyncState, string> = {
  local: 'Solo en este móvil',
  sincronizado: 'Guardado',
  sincronizando: 'Guardando…',
  'sin-conexion': 'Sin conexión',
  error: 'Error de sincronización',
}
export function SyncBadge() {
  const { state, people } = useSync(),
    { waiting, failed } = usePending(),
    { everyone, me } = usePlan()
  const others = everyone.filter(m => people.includes(m.id) && m.id !== me.id)
  if (state === 'sincronizado' && !failed && !others.length) return null
  if (state === 'sincronizando' && !others.length) return null
  return (
    <div
      className="flex min-h-8 items-center justify-center gap-2 px-5 pt-[max(8px,env(safe-area-inset-top))] text-[13px] font-medium text-gris"
      role="status"
    >
      {others.length > 0 && (
        <span className="flex items-center gap-1.5">
          <span className="punto-vivo relative size-2 rounded-full bg-pino" />
          <span className="flex -space-x-2">
            {others.slice(0, 4).map(m => (
              <Avatar key={m.id} a={m.avatar} size={24} name={m.display_name} />
            ))}
          </span>
          {others.length === 1 ? `${others[0].display_name} está aquí` : `${others.length} personas aquí`}
        </span>
      )}
      {state !== 'sincronizado' && state !== 'sincronizando' && (
        <Link href="/ajustes/" className="py-1">
          {LABEL[state]}
          {waiting > 0 && state !== 'local'
            ? ` · ${waiting} ${waiting === 1 ? 'cambio pendiente de sincronizar' : 'cambios pendientes de sincronizar'}`
            : ''}
        </Link>
      )}
      {failed > 0 && (
        <Link href="/ajustes/" className="py-1 font-semibold text-granate">
          {failed} sin enviar
        </Link>
      )}
    </div>
  )
}
export { LABEL as SYNC_LABEL }
