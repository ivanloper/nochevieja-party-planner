import { supabase } from './supabase'
import { db, getMeta, insert, rows, setMeta } from './db'
import { quiesce, stopListening, sync } from './sync'
import { stopNotices } from './avisos'
import { buildSeed } from '@/content/seed'
import type { Diet, EventRow, Member } from './types'
import { PARTY } from '@/party.config'
import { TARGET, TZ } from './time'
/** Plazas por plan. Lo impone la base de datos; aquí solo se muestra. */
export const MAX_MEMBERS = PARTY.maxGuests
export type Profile = { display_name: string; avatar: string; diet: Diet; allergies: string }

/** Nombre del dispositivo para la lista de sesiones: sistema y navegador, sin más datos. */
export function deviceName(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) {
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Mac OS/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Dispositivo'
  const app =
    typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches
      ? 'app instalada'
      : /Edg\//.test(ua)
        ? 'Edge'
        : /SamsungBrowser/.test(ua)
          ? 'Samsung Internet'
          : /Firefox|FxiOS/.test(ua)
            ? 'Firefox'
            : /Chrome|CriOS/.test(ua)
              ? 'Chrome'
              : /Safari/.test(ua)
                ? 'Safari'
                : 'navegador'
  return `${os} · ${app}`
}
export async function createPlan(p: Profile, o: { name: string; guest_count: number | null; budget: number | null }) {
  const eventId = crypto.randomUUID(),
    memberId = crypto.randomUUID()
  const seed = buildSeed(eventId)
  const event: EventRow = {
    id: eventId,
    name: o.name,
    event_date: new Date(TARGET).toISOString(),
    timezone: TZ,
    max_members: MAX_MEMBERS,
    accommodation_id: null,
    guest_count: o.guest_count,
    budget: o.budget,
    grape_reserve: 12,
    created_at: new Date().toISOString(),
  }
  const member: Member = { id: memberId, event_id: eventId, role: 'owner', ...p }
  await rows('events').put(event)
  await rows('members').put(member)
  await db.outbox.add({
    kind: 'create_event',
    table: 'events',
    row: eventId,
    event_id: eventId,
    data: { event, member: { ...member, device: deviceName() } },
  })
  if (seed.accommodation) await insert('accommodation', seed.accommodation)
  await insert('lists', seed.lists)
  await insert('items', seed.items)
  await insert('timeline', seed.timeline)
  await setMeta('member:' + eventId, memberId)
  await setMeta('event', eventId)
  void navigator.storage?.persist?.()
  void sync()
}
/** ¿Está ya creado el plan? Entonces nadie puede montar otro. */
export async function planExists(): Promise<boolean> {
  if (!supabase) return false
  const { data } = await supabase.rpc('plan_exists')
  return data === true
}
/** La sesión sigue viva pero el dispositivo perdió sus datos: se recupera el plan al que pertenece. */
export async function recoverPlan(): Promise<boolean> {
  if (await getMeta('event')) return true
  const {
    data: { session },
  } = await supabase!.auth.getSession()
  if (!session) return false
  const { data } = await supabase!
    .from('participant_sessions')
    .select('event_id,member_id')
    .eq('auth_user_id', session.user.id)
    .is('revoked_at', null)
    .order('last_seen_at', { ascending: false })
    .limit(1)
  if (!data?.[0]) return false
  await openPlan(data[0].event_id, data[0].member_id)
  return true
}
export async function openPlan(eventId: string, memberId: string) {
  stopListening()
  await setMeta('member:' + eventId, memberId)
  await setMeta('event', eventId)
  await setMeta('revoked:' + eventId, false)
  await sync()
}
/** El código como se enseña: XXXX-XXXX-XXXX. El servidor ignora guiones y mayúsculas. */
export const formatCode = (s: string, length = 12) =>
  s
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, length)
    .match(/.{1,4}/g)
    ?.join('-') ?? ''
/** El código va tras la almohadilla: no viaja al servidor web ni queda en sus registros. */
export const inviteUrl = (code: string) => `${location.origin}/unirse/#c=${code}`
export type InvitePeek = { event: string; name: string; username: string; avatar: string }
export async function peekInvite(code: string): Promise<InvitePeek | null> {
  const { data, error } = await supabase!.rpc('peek_invite', { p_code: code })
  if (error) throw new Error(friendly(error.message))
  return data
}
async function join(
  call: () => PromiseLike<{
    data: { ok: boolean; error?: string; event_id?: string; member_id?: string } | null
    error: { message: string } | null
  }>,
) {
  await enterAsGuest()
  const { data, error } = await call()
  if (error) throw new Error(friendly(error.message))
  if (!data!.ok) throw new Error(data!.error)
  await openPlan(data!.event_id!, data!.member_id!)
  void navigator.storage?.persist?.()
}
/** Primer acceso con la invitación personal: este dispositivo queda unido a esa plaza. */
export const claimInvite = (code: string, nickname: string) =>
  join(() => supabase!.rpc('claim_invite', { p_code: code, p_nickname: nickname.trim(), p_device: deviceName() }))
/** Volver a entrar con usuario y contraseña, en este o en otro dispositivo. */
export const recoverAccess = (username: string, password: string) =>
  join(() => supabase!.rpc('recover_access', { p_username: username, p_code: password, p_device: deviceName() }))
export type JoinInfo = { event_id: string; name: string; places: number }
/** ¿Se puede apuntar alguien? `null` si las inscripciones están cerradas. `?plan=` solo se usa en las pruebas, donde hay varios. */
export async function joinInfo(): Promise<JoinInfo | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('join_info', { p_event: new URLSearchParams(location.search).get('plan') })
  if (error) throw new Error(friendly(error.message))
  return data
}
/** Apuntarse uno mismo: ocupa una plaza y deja este dispositivo dentro. */
export const registerMember = (eventId: string, nickname: string, password: string) =>
  join(() =>
    supabase!.rpc('register_member', {
      p_event: eventId,
      p_nickname: nickname,
      p_password: password,
      p_device: deviceName(),
    }),
  )
/** El usuario que saldrá de un apodo. Lo decide la base de datos; esto es solo el adelanto. */
export const usernameFrom = (nickname: string) =>
  nickname
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+/, '')
    .slice(0, 26)
    .replace(/\.+$/, '') || 'persona'
export const enterAsGuest = async () => {
  const s = await supabase!.auth.getSession()
  if (s.data.session) return
  const { error } = await supabase!.auth.signInAnonymously()
  if (error) throw new Error(friendly(error.message))
}
export function friendly(m: string) {
  if (/fetch|network|load failed|abort/i.test(m)) return 'No hay conexión. Inténtalo otra vez cuando tengas internet.'
  if (/anonymous sign-ins are disabled/i.test(m))
    return 'El acceso todavía no está activado en el servidor. Avisa a quien organiza.'
  if (/row-level security|permission denied/i.test(m)) return 'No tienes permiso para hacer ese cambio.'
  if (/rate limit|too many/i.test(m)) return 'Demasiados intentos seguidos. Espera un minuto.'
  return m
}
export async function signOutHere() {
  const event = await getMeta<string>('event')
  await quiesce()
  stopNotices()
  // Un móvil sin sesión no debe seguir recibiendo avisos
  await import('./push').then(p => p.disablePush()).catch(() => {})
  // Se cierra también en el servidor; sin conexión se borra igualmente de este dispositivo
  if (event && supabase)
    await supabase.rpc('sign_out', { p_event: event }).then(
      () => {},
      () => {},
    )
  await supabase?.auth.signOut({ scope: 'local' })
  await db.delete()
  const silenced = localStorage.getItem('nochevieja-sin-avisos')
  localStorage.clear()
  if (silenced) localStorage.setItem('nochevieja-sin-avisos', silenced)
  location.href = '/bienvenida/'
}
