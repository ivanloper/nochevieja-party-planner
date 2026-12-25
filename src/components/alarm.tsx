'use client'
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ALARM_AT, TARGET, countdown, now } from '@/lib/time'
import { bell, carillon, tick, unlockAudio, audioReady } from '@/lib/sound'
import { getMeta } from '@/lib/db'
import { Btn, Confetti, Garland, Icon3D } from './ui'
import { NEW_YEAR, OLD_YEAR } from '@/party.config'
export type AlarmPrefs = { on: boolean; chimes: boolean }
export const useAlarm = () =>
  useLiveQuery(async () => (await getMeta<AlarmPrefs>('alarma')) ?? { on: false, chimes: true }) ?? {
    on: false,
    chimes: true,
  }

/** Vigila la hora: a las 23:50 suena y ocupa la pantalla; a las 00:00, doce campanadas. */
export function MidnightAlarm() {
  const prefs = useAlarm(),
    [t, setT] = useState(0),
    [hidden, setHidden] = useState(false),
    [sound, setSound] = useState(true)
  const last = useRef<{ sec: number; rang: boolean; twelve: boolean }>({ sec: -1, rang: false, twelve: false }),
    lock = useRef<WakeLockSentinel | null>(null)
  const p = useRef(prefs)
  p.current = prefs
  useEffect(() => {
    const i = setInterval(() => setT(now()), 250)
    return () => clearInterval(i)
  }, [])
  useEffect(() => {
    // cualquier toque desbloquea el sonido si la alarma está activa
    const f = () => {
      if (p.current.on && !audioReady()) void unlockAudio()
    }
    addEventListener('pointerdown', f)
    return () => removeEventListener('pointerdown', f)
  }, [])
  const inside = prefs.on && t >= ALARM_AT && t < TARGET + 45_000
  useEffect(() => {
    if (!inside) return
    const take = () => {
      if (document.visibilityState === 'visible')
        navigator.wakeLock
          ?.request('screen')
          .then(l => {
            lock.current = l
          })
          .catch(() => {})
    }
    take()
    document.addEventListener('visibilitychange', take)
    return () => {
      document.removeEventListener('visibilitychange', take)
      void lock.current?.release()
    }
  }, [inside])
  useEffect(() => {
    if (!inside) return
    const L = last.current,
      left = Math.ceil((TARGET - t) / 1000)
    if (!L.rang && left > 0) {
      L.rang = true
      void unlockAudio().then(ok => {
        setSound(ok)
        if (ok) carillon()
      })
      navigator.vibrate?.([400, 200, 400, 200, 800])
      setHidden(false)
    }
    if (left !== L.sec) {
      L.sec = left
      if (left > 0 && left < 595 && left % 60 === 0) bell(660, 0, 0.5)
      if (left > 0 && left <= 10) tick()
    }
    if (left <= 0 && !L.twelve) {
      L.twelve = true
      setHidden(false)
      if (left > -3 && p.current.chimes) for (let i = 0; i < 12; i++) bell(294, i * 3, 0.8, 4)
      navigator.vibrate?.(1000)
    }
  }, [t, inside])
  if (!inside || hidden) return null
  const c = countdown(t),
    n = Math.min(12, Math.floor((t - TARGET) / 3000) + 1)
  return (
    <div
      role="alertdialog"
      aria-label="Faltan minutos para las doce"
      className="velo fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_30%,#26326b,#080d1c_72%)] px-6 text-center text-white"
    >
      <Garland className="absolute inset-x-0 top-0 h-24" />
      {c.done ? (
        <>
          <Confetti />
          <p className="text-lg font-semibold text-[#f6dcae]">
            {n < 12 || t < TARGET + 36000 ? `Campanada ${n} de 12` : 'Lo conseguimos'}
          </p>
          <h2 className="mt-2 text-5xl font-extrabold">¡Feliz {NEW_YEAR}! 🥂</h2>
          <div className="mt-8 grid grid-cols-6 gap-3">
            {Array.from({ length: 12 }, (_, i) => (
              <Icon3D key={i} e="🍇" size={44} className={i < n ? 'hecho' : 'opacity-25 grayscale'} />
            ))}
          </div>
        </>
      ) : (
        <>
          <Icon3D e="🔔" size={92} className="latido" />
          <p className="mt-4 text-lg font-semibold text-[#f6dcae]">
            {c.minutes >= 9 ? `¡Últimos diez minutos de ${OLD_YEAR}!` : 'Ya casi…'}
          </p>
          <div role="timer" className="mt-1 text-[clamp(84px,27vw,170px)] leading-none font-extrabold tabular-nums">
            {String(c.minutes).padStart(2, '0')}:{String(c.seconds).padStart(2, '0')}
          </div>
          <p className="mt-5 max-w-xs text-lg text-white/90">
            Uvas en la mano, copas llenas, tele puesta y móvil preparado para la foto.
          </p>
        </>
      )}
      {!sound && !c.done && (
        <Btn
          kind="white"
          className="mt-6"
          onClick={async () => {
            const ok = await unlockAudio()
            setSound(ok)
            if (ok) carillon()
          }}
        >
          Activar el sonido
        </Btn>
      )}
      <button
        className="mt-8 min-h-12 px-6 font-semibold text-white/85 underline underline-offset-4"
        onClick={() => setHidden(true)}
      >
        Volver a la app
      </button>
    </div>
  )
}
