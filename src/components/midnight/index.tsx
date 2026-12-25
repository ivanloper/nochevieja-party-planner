'use client'
import { useEffect, useRef, useState } from 'react'
import { TARGET, now, utcToZonedInput } from '@/lib/time'
import type { ClockTime, Midnight } from './scene'

const FRAME = 1000 / 30
const quiet = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.hasAttribute('data-calma') ||
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

/** La hora de la fiesta en cada instante. La zona horaria solo se consulta una vez por minuto. */
function partyClock() {
  let minute = -1
  let hours = 0
  let minutes = 0
  return (ms: number): ClockTime => {
    const m = Math.floor(ms / 60_000)
    if (m !== minute) {
      minute = m
      const [h, mi] = utcToZonedInput(new Date(ms).toISOString()).slice(11).split(':').map(Number)
      hours = h
      minutes = mi
    }
    return { hours, minutes, seconds: (ms % 60_000) / 1000 }
  }
}

/**
 * El reloj de medianoche en 3D. Es un adorno: no recibe toques ni tapa nada.
 * - Primero se ve una imagen fija; three.js solo se descarga cuando el reloj está en pantalla.
 * - Con movimiento reducido, modo calma, ahorro de datos o sin WebGL 2, se queda la imagen.
 * - Se para fuera de pantalla y con la app en segundo plano, y nunca pasa de 30 imágenes por segundo.
 * - Si el móvil no puede con ello, vuelve a la imagen fija.
 */
export function MidnightClock({
  layout,
  className = '',
  time = now,
}: {
  layout: 'card' | 'portrait'
  className?: string
  /** Instante que marca el reloj; los fuegos empiezan cuando pasa de las doce. */
  time?: () => number
}) {
  const box = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState(false)
  const source = useRef(time)
  source.current = time

  useEffect(() => {
    const el = box.current!
    let stop = () => {}
    let gone = false
    let started = false

    const start = async () => {
      if (started || quiet()) return
      started = true
      const canvas = document.createElement('canvas')
      if (!canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true })) return
      const [T, { createMidnight }] = await Promise.all([import('three'), import('./scene')])
      if (gone) return
      const phone = innerWidth < 768 || (navigator.hardwareConcurrency ?? 4) <= 4
      const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
      renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 1.75))
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.05
      renderer.shadowMap.enabled = true
      renderer.shadowMap.autoUpdate = false
      const midnight: Midnight = createMidnight(renderer, { detail: phone ? 0.22 : 0.42, layout, fireworks: false })
      canvas.className = 'absolute inset-0 size-full'
      el.append(canvas)

      const clock = partyClock()
      const began = performance.now()
      let raf = 0
      let last = 0
      let frames = 0
      let slow = 0
      let visible = true
      const resize = () => {
        const { clientWidth: w, clientHeight: h } = el
        if (!w || !h) return
        renderer.setSize(w, h, false)
        midnight.resize(w, h, renderer.getPixelRatio())
      }
      const draw = (t: number) => {
        raf = requestAnimationFrame(draw)
        if (t - last < FRAME - 2) return
        // Los primeros fotogramas compilan materiales: no cuentan
        if (frames > 12) slow = slow * 0.95 + (t - last > 90 ? 0.05 : 0)
        last = t
        const at = source.current()
        midnight.celebrate(at >= TARGET)
        midnight.update((t - began) / 1000, clock(at))
        if (frames++ % 6 === 0) renderer.shadowMap.needsUpdate = true
        renderer.render(midnight.scene, midnight.camera)
        if (frames === 2) setLive(true)
        if (slow > 0.6) stop()
      }
      const play = () => {
        cancelAnimationFrame(raf)
        if (gone || !visible || document.hidden) return
        last = performance.now()
        frames = Math.min(frames, 6)
        raf = requestAnimationFrame(draw)
      }
      const sizes = new ResizeObserver(resize)
      const sight = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting
        play()
      })
      const calm = new MutationObserver(() => quiet() && stop())
      const reduced = matchMedia('(prefers-reduced-motion: reduce)')
      const onReduced = () => quiet() && stop()
      const onLost = (e: Event) => {
        e.preventDefault()
        stop()
      }
      stop = () => {
        stop = () => {}
        cancelAnimationFrame(raf)
        sizes.disconnect()
        sight.disconnect()
        calm.disconnect()
        reduced.removeEventListener('change', onReduced)
        document.removeEventListener('visibilitychange', play)
        canvas.removeEventListener('webglcontextlost', onLost)
        midnight.dispose()
        renderer.dispose()
        canvas.remove()
        if (!gone) setLive(false)
      }
      resize()
      sizes.observe(el)
      sight.observe(el)
      calm.observe(document.documentElement, { attributeFilter: ['data-calma'] })
      reduced.addEventListener('change', onReduced)
      document.addEventListener('visibilitychange', play)
      canvas.addEventListener('webglcontextlost', onLost)
      play()
    }

    // Espera a que el reloj se vea y la página haya terminado lo importante
    let timer: ReturnType<typeof setTimeout>
    const first = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      first.disconnect()
      timer = setTimeout(() => void start().catch(() => {}), 600)
    })
    first.observe(el)
    return () => {
      gone = true
      clearTimeout(timer)
      first.disconnect()
      stop()
    }
  }, [layout])

  return (
    <div ref={box} aria-hidden className={`pointer-events-none overflow-hidden bg-abismo ${className}`}>
      <img
        src={`/noche/${layout}.webp`}
        alt=""
        className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${layout === 'card' ? 'object-right' : ''} ${live ? 'opacity-0' : ''}`}
      />
    </div>
  )
}
