'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { useNow } from '@/components/countdown'
import { MidnightClock } from '@/components/midnight'
import { TARGET, countdown, now } from '@/lib/time'
import { bell, unlockAudio } from '@/lib/sound'
import { NEW_YEAR } from '@/party.config'

/** El ensayo empieza diez segundos antes de las doce y dura lo que tardan los fuegos en lucirse. */
const LEAD = 10_000
const REHEARSAL = 28_000

export default function MidnightPage() {
  const start = useRef<number | null>(null)
  const [rehearsing, setRehearsing] = useState(false)
  const time = useCallback(() => (start.current === null ? now() : TARGET - LEAD + Date.now() - start.current), [])
  const tick = useNow()
  const c = countdown(tick === null ? 0 : time())
  useEffect(() => {
    if (!rehearsing) return
    const end = setTimeout(() => {
      start.current = null
      setRehearsing(false)
    }, REHEARSAL)
    return () => clearTimeout(end)
  }, [rehearsing])
  const rehearse = async () => {
    start.current = Date.now()
    setRehearsing(true)
    // Suena porque se ha tocado el botón; nunca al abrir la página
    if (await unlockAudio()) for (let i = 0; i < 6; i++) bell(294, LEAD / 1000 + i * 2.6, 0.6, 4)
  }
  return (
    <section className="fixed inset-0 z-[60] overflow-hidden bg-abismo text-white">
      <h1 className="sr-only">Reloj de medianoche</h1>
      <MidnightClock layout="portrait" time={time} className="absolute inset-0" />
      <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgb(8_13_28/.92)_30%,transparent)] px-6 pt-24 pb-[max(26px,env(safe-area-inset-bottom))] text-center">
        {tick !== null && c.done ? (
          <p className="font-gala text-[54px] leading-none font-semibold text-[#f6dcae] lg:text-8xl">
            ¡Feliz {NEW_YEAR}!
          </p>
        ) : (
          <div role="timer" className="font-gala text-[42px] leading-none font-medium text-[#f6dcae] lg:text-7xl">
            {tick === null ? (
              '··'
            ) : (
              <>
                {c.days > 0 && (
                  <span className="mr-4 whitespace-nowrap">
                    {c.days} {c.days === 1 ? 'día' : 'días'}
                  </span>
                )}
                <span className="whitespace-nowrap">
                  {[c.hours, c.minutes, c.seconds].map((n, i) => (
                    <span key={i}>
                      {i > 0 && ':'}
                      {[...String(n).padStart(2, '0')].map((d, j) => (
                        <span key={j} className="inline-block w-[0.56em]">
                          {d}
                        </span>
                      ))}
                    </span>
                  ))}
                </span>
              </>
            )}
          </div>
        )}
        <button
          onClick={() => void rehearse()}
          disabled={rehearsing}
          className="pulsar mt-5 min-h-12 rounded-full bg-[#f6dcae] px-6 font-semibold text-noche"
        >
          {rehearsing ? 'Ensayando…' : 'Ensayar las campanadas'}
        </button>
      </div>
      <Link
        href="/"
        aria-label="Cerrar el reloj"
        className="pulsar absolute top-[max(14px,env(safe-area-inset-top))] right-4 grid size-12 place-items-center rounded-full bg-abismo/70 backdrop-blur-sm"
      >
        <X />
      </Link>
    </section>
  )
}
