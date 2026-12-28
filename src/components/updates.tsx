'use client'
import { useEffect, useRef, useState } from 'react'
import { RefreshCcw } from 'lucide-react'

/** ¿Hay algo a medias que una recarga se llevaría? Una ventana abierta (hoja, cámara, campanadas), un ticket sin
    guardar, un vídeo en marcha o algo escrito que sigue en pantalla. */
const busy = (typed: Set<Element>) =>
  !!document.querySelector('dialog[open], [role="alertdialog"], [data-ocupado]') ||
  [...document.querySelectorAll('video, audio')].some(m => !(m as HTMLMediaElement).paused) ||
  [...typed].some(e => e.isConnected && ((e as HTMLInputElement).value ?? e.textContent) !== '')

/** Registra el funcionamiento sin conexión y carga sola cada versión nueva, sin pisar lo que se esté haciendo. */
export function Updates() {
  const [held, setHeld] = useState(false),
    now = useRef(() => {})
  useEffect(() => {
    // La demo vive en una subcarpeta y no necesita funcionar sin conexión
    if (process.env.NEXT_PUBLIC_DEMO === '1') return
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const had = !!navigator.serviceWorker.controller,
      typed = new Set<Element>()
    let registration: ServiceWorkerRegistration | undefined,
      waiting: ServiceWorker | null = null,
      changed = false,
      done = false
    // Primero se activa la que espera y, cuando ya manda, se recarga (también si la activó otra ventana)
    now.current = () => {
      if (!changed) waiting?.postMessage('actualizar')
      else if (!done) {
        done = true
        location.reload()
      }
    }
    const apply = () => {
      if (!waiting && !changed) return
      if (busy(typed)) setHeld(true)
      else now.current()
    }
    const change = () => {
      if (had) {
        changed = true
        apply()
      }
    }
    const type = (e: Event) => {
      if (e.target instanceof Element && !e.target.matches('[type=checkbox], [type=radio], [type=range], [type=file]'))
        typed.add(e.target)
    }
    // Una app abierta desde hace días no vuelve a pedir la página: hay que preguntar al volver a ella
    const check = () => {
      if (document.visibilityState === 'visible') void registration?.update().catch(() => {})
      apply()
    }
    navigator.serviceWorker.addEventListener('controllerchange', change)
    document.addEventListener('input', type, true)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    const timers = [setInterval(apply, 2000), setInterval(check, 5 * 60_000)]
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then(r => {
        registration = r
        const seen = (w: ServiceWorker | null) => {
          if (!w) return
          const f = () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) {
              waiting = w
              apply()
            }
          }
          f()
          w.addEventListener('statechange', f)
        }
        seen(r.waiting)
        r.addEventListener('updatefound', () => seen(r.installing))
        check()
      })
      .catch(() => {})
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', change)
      document.removeEventListener('input', type, true)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
      timers.forEach(clearInterval)
    }
  }, [])
  // Solo se ve mientras hay algo a medias: quien quiera, actualiza ya
  if (!held) return null
  return (
    <button
      type="button"
      onClick={() => now.current()}
      className="no-imprimir fixed top-[max(12px,env(safe-area-inset-top))] left-1/2 z-[60] flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-pino px-5 text-sm font-semibold whitespace-nowrap text-white shadow-xl"
    >
      <RefreshCcw size={17} />
      Hay una versión nueva. Actualizar
    </button>
  )
}
