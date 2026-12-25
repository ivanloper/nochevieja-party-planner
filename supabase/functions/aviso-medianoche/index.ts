// GET  → clave pública para suscribirse a las notificaciones.
// POST → solo lo puede lanzar la base de datos (x-cron-secret):
//          {cola:true}  envía los avisos del grupo que estén esperando
//          {year}       envía el aviso de los últimos diez minutos de ese año a todas las suscripciones
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type',
  'access-control-allow-methods': 'GET, OPTIONS',
}
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, 'content-type': 'application/json' } })
const url = Deno.env.get('SUPABASE_URL')!
const secret =
  (() => {
    try {
      return Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? ''))[0] as string
    } catch {
      return undefined
    }
  })() ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const db = createClient(url, secret, { auth: { persistSession: false } })
type Config = { vapid_public: string; vapid_private: string; cron_secret: string }
type Sub = { id: string; endpoint: string; p256dh: string; auth: string }
type Message = {
  ids: string[]
  title: string
  body: string
  url: string
  tag: string
  urgent: boolean
  subs: Sub[] | null
}
async function config() {
  const read = async () => {
    const { data, error } = await db.from('push_config').select('*').single()
    if (error) throw error
    return data
  }
  const c = await read()
  if (c.vapid_public) return c
  const k = webpush.generateVAPIDKeys()
  // Solo gana la primera petición: las demás leen lo que quedó guardado
  const { error } = await db
    .from('push_config')
    .update({
      vapid_public: k.publicKey,
      vapid_private: k.privateKey,
      function_url: `${url}/functions/v1/aviso-medianoche`,
    })
    .eq('id', true)
    .is('vapid_public', null)
  if (error) throw error
  return await read()
}
async function send(c: Config, s: Sub, payload: object, TTL: number, urgency: 'high' | 'normal') {
  try {
    await webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      JSON.stringify(payload),
      {
        TTL,
        urgency,
        vapidDetails: {
          subject: url.startsWith('https') ? url : 'https://localhost',
          publicKey: c.vapid_public,
          privateKey: c.vapid_private,
        },
      },
    )
    return { ok: true, status: 201 }
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode ?? 0
    if (status !== 404 && status !== 410) console.error('aviso no enviado', status || (e as Error).message)
    return { ok: false, status }
  }
}
async function queue(c: Config) {
  const { data, error } = await db.rpc('push_claim')
  if (error) throw error
  const jobs = (data as Message[]).flatMap(m => (m.subs ?? []).map(s => ({ m, s })))
  const results: unknown[] = []
  for (let i = 0; i < jobs.length; i += 25)
    await Promise.all(
      jobs.slice(i, i + 25).map(async ({ m, s }) => {
        const r = await send(
          c,
          s,
          { title: m.title, body: m.body, url: m.url, tag: m.tag },
          86400,
          m.urgent ? 'high' : 'normal',
        )
        results.push({ ids: m.ids, subscription_id: s.id, ...r })
      }),
    )
  if (results.length) {
    const done = await db.rpc('push_done', { p_results: results })
    if (done.error) throw done.error
  }
  return { enviados: results.filter(r => (r as { ok: boolean }).ok).length, total: results.length }
}
async function midnight(c: Config, year: number) {
  const { data: subs, error } = await db
    .from('push_subscriptions')
    .select('id,endpoint,p256dh,auth')
    .eq('midnight', true)
  if (error) throw error
  const payload = {
    title: `¡Últimos 10 minutos de ${year}!`,
    body: 'Uvas en la mano y copas llenas. Abre la app para la cuenta atrás.',
    url: '/',
    tag: 'medianoche',
    insist: true,
  }
  let sent = 0
  const gone: string[] = []
  for (let i = 0; i < subs.length; i += 25)
    await Promise.all(
      subs.slice(i, i + 25).map(async s => {
        const r = await send(c, s, payload, 600, 'high')
        if (r.ok) sent++
        else if (r.status === 404 || r.status === 410) gone.push(s.id)
      }),
    )
  if (gone.length) await db.from('push_subscriptions').delete().in('id', gone)
  return { enviados: sent, caducados: gone.length }
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  try {
    const c = await config()
    if (req.method === 'GET') return json({ publicKey: c.vapid_public })
    if (req.method !== 'POST' || req.headers.get('x-cron-secret') !== c.cron_secret)
      return json({ error: 'No autorizado' }, 401)
    const body = await req.json().catch(() => ({}))
    return json(body.cola ? await queue(c) : await midnight(c, Number(body.year) || new Date().getFullYear()))
  } catch (e) {
    console.error(e)
    return json({ error: 'Error interno' }, 500)
  }
})
