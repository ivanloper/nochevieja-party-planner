'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Expand } from 'lucide-react'
import { countdown, now } from '@/lib/time'
import { NEW_YEAR } from '@/party.config'
import { MidnightClock } from './midnight'

export function useNow() {
  const [t, setT] = useState<number | null>(null)
  useEffect(() => {
    setT(now())
    const i = setInterval(() => setT(now()), 500)
    return () => clearInterval(i)
  }, [])
  return t
}
const two = (n: number) => String(n).padStart(2, '0')

export function Countdown() {
  const t = useNow()
  const c = countdown(t ?? 0)
  return (
    <section
      aria-label="Cuenta atrás hasta las campanadas"
      className="relative mx-5 h-[232px] overflow-hidden rounded-[26px] bg-abismo text-white shadow-[0_18px_40px_-18px_rgb(8_13_28/.8)] lg:mx-0 lg:h-[330px]"
    >
      <MidnightClock layout="card" className="absolute inset-0" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(8_13_28/.88)_8%,rgb(8_13_28/.5)_42%,transparent_64%)]" />
      <div className="relative flex h-full max-w-[60%] flex-col justify-center px-5 lg:px-10">
        {t !== null && c.done ? (
          <p className="font-gala text-[42px] leading-none font-semibold text-[#f6dcae] lg:text-7xl">
            ¡Feliz {NEW_YEAR}!
          </p>
        ) : (
          <>
            <p className="text-sm font-medium text-white/90 lg:text-lg">Para las campanadas faltan</p>
            <div role="timer" className="mt-1.5">
              <p className="font-gala text-[56px] leading-[0.95] font-medium whitespace-nowrap text-[#f6dcae] lg:text-[104px]">
                {t === null ? '··' : c.days}
                <span className="ml-2 text-[26px] lg:text-5xl">{c.days === 1 ? 'día' : 'días'}</span>
              </p>
              <p className="mt-2.5 flex gap-3 text-[15px] font-semibold tabular-nums lg:mt-5 lg:gap-6 lg:text-2xl">
                {(
                  [
                    [c.hours, 'h'],
                    [c.minutes, 'min'],
                    [c.seconds, 's'],
                  ] as const
                ).map(([v, l]) => (
                  <span key={l} className="whitespace-nowrap">
                    {t === null ? '··' : two(v)} <span className="font-medium text-white/80">{l}</span>
                  </span>
                ))}
              </p>
            </div>
          </>
        )}
      </div>
      <Link
        href="/reloj/"
        aria-label="Ver el reloj a pantalla completa"
        className="pulsar absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-abismo/70 text-white backdrop-blur-sm"
      >
        <Expand size={19} />
      </Link>
    </section>
  )
}
