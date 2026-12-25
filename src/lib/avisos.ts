'use client'
// Avisos propios: se leen del servidor y llegan en directo. No se guardan en el móvil.
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'

export type Notice = {
  id: string
  kind: string
  category: string
  title: string
  body: string
  route: string
  priority: boolean
  actor_id: string | null
  read_at: string | null
  created_at: string
}
export const CATEGORIES: [string, string, string][] = [
  ['participantes', 'Nuevos participantes', ''],
  ['productos', 'Nuevos productos y pedidos', ''],
  ['listas', 'Nuevas listas', ''],
  ['aportaciones', 'Aportaciones', ''],
  ['comunes', 'Compras comunes', 'Las nuevas y aquellas en las que participas'],
  ['compras', 'Compras realizadas', 'Lo que has pedido o compartes'],
  ['tareas', 'Tareas', 'Las que te encargan'],
  ['grupo', 'Votaciones y fotos', ''],
  ['admin', 'Actividad administrativa', 'Problemas de acceso'],
]
let list: Notice[] = [],
  member = '',
  channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
const subs = new Set<() => void>(),
  NONE: Notice[] = []
const set = (l: Notice[]) => {
  list = l
  subs.forEach(f => f())
}
export const useNotices = () =>
  useSyncExternalStore(
    f => {
      subs.add(f)
      return () => {
        subs.delete(f)
      }
    },
    () => list,
    () => NONE,
  )
export const useUnread = () => useNotices().filter(n => !n.read_at).length

export async function loadNotices() {
  if (!supabase || !member) return
  const who = member,
    { data } = await supabase
      .from('notifications')
      .select('id,kind,category,title,body,route,priority,actor_id,read_at,created_at')
      .eq('member_id', who)
      .eq('in_app', true)
      .order('created_at', { ascending: false })
      .limit(150)
  if (data && who === member) set(data as Notice[])
}
export async function watchNotices(id: string) {
  if (!supabase || id === member) return
  if (channel) void supabase.removeChannel(channel)
  member = id
  set([])
  await supabase.realtime.setAuth()
  channel = supabase
    .channel('avisos:' + id)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'notifications', filter: `member_id=eq.${id}` },
      () => void loadNotices(),
    )
    .subscribe(s => {
      if (s === 'SUBSCRIBED') void loadNotices()
    })
  await loadNotices()
}
export function stopNotices() {
  if (channel && supabase) void supabase.removeChannel(channel)
  channel = null
  member = ''
  set([])
}
/** Sin identificadores, todos. Se marca al instante y después se guarda. */
export async function markRead(event: string, ids?: string[]) {
  const at = new Date().toISOString()
  set(list.map(n => (!n.read_at && (!ids || ids.includes(n.id)) ? { ...n, read_at: at } : n)))
  const r = await supabase?.rpc('mark_read', { p_event: event, p_ids: ids ?? null })
  if (r?.error) void loadNotices()
}
