// Utilidades de las pruebas de base de datos. Solo contra el Supabase local.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execSync } from 'node:child_process'
import { randomUUID as id } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

export { id }
const env = Object.fromEntries(
  fs
    .readFileSync('.env.test.local', 'utf8')
    .trim()
    .split('\n')
    .map(l => l.trim().split(/=(.*)/s)),
)
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL
assert.match(URL_, /127\.0\.0\.1|localhost/, 'estas pruebas solo se ejecutan en local')
// La clave de servicio de pruebas no se guarda en el proyecto: la da el Supabase local
const SERVICE = execSync('npx supabase status -o env', { encoding: 'utf8' }).match(/SERVICE_ROLE_KEY="?([^"\r\n]+)/)[1]
/**
 * Docker en Windows deja a veces una conexión local sin contestar. Se repite solo lo que es seguro repetir:
 * las lecturas y lo que no llegó a conectar. Un rechazo de la base de datos nunca se repite.
 */
const patient = async (url, init = {}) => {
  const read = (init.method ?? 'GET') === 'GET'
  for (let left = 3; ; left--) {
    try {
      return await fetch(url, read ? { ...init, signal: AbortSignal.timeout(4000) } : init)
    } catch (e) {
      if (!left || !(read || e.cause?.code === 'UND_ERR_CONNECT_TIMEOUT')) throw e
    }
  }
}
export const client = (key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) =>
  createClient(URL_, key, { auth: { persistSession: false }, global: { fetch: patient } })
/** Acceso directo a PostgreSQL, sin RLS: para comprobar lo que de verdad ha quedado guardado. */
export const root = client(SERVICE)
export const ok = r => {
  assert.ifError(r.error)
  return r.data
}
/** La operación tiene que haber fallado, o no haber tocado ni una fila. */
export const denied = (r, what) =>
  assert.ok(r.error || (r.data ?? []).length === 0, `se ha permitido: ${what ?? JSON.stringify(r.data)}`)
export const fails = (r, re, what) => assert.match(r.error?.message ?? 'aceptado', re, what)
export const anon = async () => {
  const c = client()
  ok(await c.auth.signInAnonymously())
  return c
}
export const row = async (table, key) => ok(await root.from(table).select('*').eq('id', key).maybeSingle())

/** En producción solo existe un plan; las pruebas necesitan uno aislado cada vez. */
export const single = async on => ok(await root.from('app_config').update({ single_event: on }).eq('id', true))
/** Un plan con su organizadora y una lista. */
export async function plan(name = 'Organizadora') {
  await single(false)
  const c = await anon(),
    E = id(),
    m = id(),
    L = id()
  ok(await c.rpc('create_event', { p_event: { id: E, name: 'Nochevieja' }, p_member: { id: m, display_name: name } }))
  ok(await c.from('lists').insert({ id: L, event_id: E, name: 'Compra', created_by: m }))
  return { c, E, m, L }
}
export const addMember = async (p, name, username) => {
  const m = id()
  ok(await p.c.from('members').insert({ id: m, event_id: p.E, display_name: name, ...(username ? { username } : {}) }))
  return m
}
export const invite = async (c, m) => ok(await c.rpc('invite_member', { p_member: m }))
export const claim = async (c, code, nickname) =>
  ok(await c.rpc('claim_invite', { p_code: code, p_nickname: nickname ?? null, p_device: 'Pruebas' }))
/** Alta completa: la organizadora la añade, le da su código y entra desde su móvil. */
export async function person(p, name, username) {
  const m = await addMember(p, name, username),
    code = await invite(p.c, m),
    c = await anon(),
    r = await claim(c, code)
  assert.equal(r.ok, true, r.error)
  return { c, m, code, name }
}
export const item = (p, who, data) => ({
  id: id(),
  event_id: p.E,
  list_id: p.L,
  name: 'Cosa',
  entry_type: 'product',
  owner_id: who.m,
  created_by: who.m,
  ...data,
})
export const add = async (p, who, data) => {
  const v = item(p, who, data)
  ok(await who.c.from('items').insert(v))
  return v.id
}
export const edit = (who, key, data) => who.c.from('items').update(data).eq('id', key).select()
export const userOf = async m => (await row('members', m)).username
/** La respuesta de una persona a un producto: una por persona y producto. */
export const reply = (who, p, item, data = {}, member = who.m) =>
  who.c
    .from('responses')
    .upsert(
      {
        id: `${item}:${member}`,
        event_id: p.E,
        item_id: item,
        member_id: member,
        response: 'quiero',
        quantity: 1,
        unit: '',
        ...data,
      },
      { onConflict: 'id' },
    )
    .select()
export const join = (who, p, item, member, data = {}) =>
  who.c
    .from('purchase_members')
    .upsert({ id: `${item}:${member}`, event_id: p.E, item_id: item, member_id: member, ...data }, { onConflict: 'id' })
    .select()
export const buy = (who, p, item, quantity, data = {}) =>
  who.c
    .from('purchases')
    .insert({ id: id(), event_id: p.E, item_id: item, member_id: who.m, quantity, unit: '', ...data })
    .select()
