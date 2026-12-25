'use client'
import { useEffect, useState } from 'react'
import { RefreshCcw } from 'lucide-react'
/** Registra el funcionamiento sin conexión y avisa, sin recargar por sorpresa, cuando hay versión nueva. */
export function Updates() {
  const [next, setNext] = useState<ServiceWorker | null>(null)
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    let asked = false
    const had = !!navigator.serviceWorker.controller
    const change = () => {
      if (had && !asked) {
        asked = true
        location.reload()
      }
    }
    navigator.serviceWorker.addEventListener('controllerchange', change)
    let timer: ReturnType<typeof setInterval>
    navigator.serviceWorker
      .register('/sw.js')
      .then(r => {
        const seen = (w: ServiceWorker | null) => {
          if (!w) return
          const f = () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) setNext(w)
          }
          f()
          w.addEventListener('statechange', f)
        }
        seen(r.waiting)
        r.addEventListener('updatefound', () => seen(r.installing))
        timer = setInterval(() => void r.update().catch(() => {}), 30 * 60_000)
      })
      .catch(() => {})
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', change)
      clearInterval(timer)
    }
  }, [])
  if (!next) return null
  return (
    <button
      type="button"
      onClick={() => next.postMessage('actualizar')}
      className="no-imprimir fixed top-[max(12px,env(safe-area-inset-top))] left-1/2 z-[60] flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-pino px-5 text-sm font-semibold whitespace-nowrap text-white shadow-xl"
    >
      <RefreshCcw size={17} />
      Hay una versión nueva. Actualizar
    </button>
  )
}
