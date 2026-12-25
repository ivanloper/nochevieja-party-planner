import { createClient, type SupabaseClient } from '@supabase/supabase-js'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
// Una petición que no contesta no puede dejar colgada la sincronización: se corta y se reintenta.
// Se corta con abort() y no con AbortSignal.timeout, cuyo código de error se confundiría con un rechazo de la base de datos.
const timed: typeof fetch = (input, init) => {
  const c = new AbortController(),
    address = String(input instanceof Request ? input.url : input)
  setTimeout(() => c.abort(), address.includes('/storage/') ? 90_000 : 12_000)
  init?.signal?.addEventListener('abort', () => c.abort())
  return fetch(input, { ...init, signal: c.signal })
}
/** null si el proyecto no está configurado: la app funciona entonces solo en este dispositivo. */
export const supabase: SupabaseClient | null =
  url && key && typeof window !== 'undefined'
    ? createClient(url, key, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: 'nochevieja-sesion',
        },
        global: { fetch: timed },
      })
    : null
export type Providers = { anonymous: boolean; reachable: boolean }
let cached: Promise<Providers> | null = null
/** Pregunta al servidor qué accesos están activados de verdad, para no enseñar botones que fallan. */
export function providers(): Promise<Providers> {
  if (!url || !key) return Promise.resolve({ anonymous: false, reachable: false })
  return (cached ??= fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    .then(r => r.json())
    .then(s => ({ anonymous: !!s.external?.anonymous_users, reachable: true }))
    .catch(() => {
      cached = null
      return { anonymous: false, reachable: false }
    }))
}
export const functionUrl = (name: string) => `${url}/functions/v1/${name}`
