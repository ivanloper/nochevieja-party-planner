/* Generado por scripts/build-sw.mjs */
const VERSION = '__VERSION__',
  CORE = __CORE__,
  EXTRA = __EXTRA__
const SHELL = 'app-' + VERSION,
  MEDIA = 'medios'
const IMAGE = /^\/(icons|fotos|disfraz)\/.+\.(webp|png|jpg)$/,
  KEPT = /^\/(ocr|_next\/static)\//
const keeps = p => IMAGE.test(p) || KEPT.test(p)
const put = async (cache, url) => {
  const r = await fetch(url, { cache: url.includes('/_next/static/') ? 'default' : 'reload' })
  if (!r.ok) throw new Error(url)
  await cache.put(url, r)
}
const pool = async (list, f, n = 8) => {
  const q = [...list]
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (q.length) await f(q.shift())
    }),
  )
}
self.addEventListener('install', e =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(SHELL)
      await pool(CORE, u => put(c, u))
      // Fotos e iconos: si alguna falla, la app se instala igual y se guarda al verla
      const m = await caches.open(MEDIA)
      await pool(EXTRA, async u => {
        if (!(await m.match(u))) await put(m, u).catch(() => {})
      })
    })(),
  ),
)
self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('app-') && k !== SHELL) await caches.delete(k)
      // Versiones anteriores guardaban aquí la pantalla de fotos y la dejaban congelada: se limpia
      const m = await caches.open(MEDIA)
      for (const r of await m.keys()) if (!keeps(new URL(r.url).pathname)) await m.delete(r)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('message', e => {
  if (e.data === 'actualizar') self.skipWaiting()
})
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/sw.js') return
  e.respondWith(
    (async () => {
      const hit =
        (await caches.match(e.request, { ignoreSearch: true, cacheName: SHELL })) ??
        (await caches.match(e.request, { ignoreSearch: true }))
      if (hit) return hit
      try {
        const r = await fetch(e.request)
        if (r.ok && r.status === 200 && keeps(u.pathname)) {
          const copy = r.clone()
          e.waitUntil(caches.open(MEDIA).then(c => c.put(u.pathname, copy)))
        }
        return r
      } catch (x) {
        if (e.request.mode === 'navigate') {
          const p = u.pathname.endsWith('/') ? u.pathname : u.pathname + '/'
          return (await caches.match(p)) ?? (await caches.match('/'))
        }
        throw x
      }
    })(),
  )
})
self.addEventListener('push', e => {
  let d = {}
  try {
    d = e.data.json()
  } catch {
    /* aviso sin datos */
  }
  e.waitUntil(
    (async () => {
      await self.registration.showNotification(d.title ?? 'Nochevieja', {
        body: d.body ?? '',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: d.tag,
        renotify: !!d.tag,
        requireInteraction: !!d.insist,
        vibrate: d.insist ? [400, 200, 400, 200, 800] : [200, 100, 200],
        data: { url: d.url ?? '/' },
      })
      for (const w of await self.clients.matchAll({ type: 'window' })) w.postMessage({ tipo: 'aviso' })
    })(),
  )
})
// Al tocarlo se abre la pantalla exacta; si la app ya está abierta, se la lleva allí
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(
    (async () => {
      const url = new URL(e.notification.data?.url ?? '/', location.origin)
      if (url.origin !== location.origin) return
      const [w] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (!w) return self.clients.openWindow(url.href)
      await w.focus()
      w.postMessage({ tipo: 'abrir', url: url.pathname + url.search })
    })(),
  )
})
