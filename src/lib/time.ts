import { NEW_YEAR, PARTY } from '@/party.config'

export const TZ = PARTY.timeZone
/** Las 00:00 del 1 de enero en la zona horaria de la fiesta. */
export const TARGET = zonedToUtc(`${NEW_YEAR}-01-01T00:00`, TZ).getTime()
export const ALARM_AT = TARGET - 10 * 60_000

/** Convierte una hora de pared («2026-12-31T16:00») de una zona horaria en un instante real. */
export function zonedToUtc(local: string, tz: string): Date {
  const asUtc = new Date(local + (local.length === 16 ? ':00Z' : 'Z')).getTime()
  const offset = (t: number) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
        .formatToParts(t)
        .map(x => [x.type, x.value]),
    )
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t
  }
  const first = asUtc - offset(asUtc)
  return new Date(asUtc - offset(first))
}
/** Instante → valor para <input type="datetime-local"> en la hora de la fiesta. */
export function utcToZonedInput(iso: string, tz = TZ): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(new Date(iso))
      .map(x => [x.type, x.value]),
  )
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}
export function countdown(now: number, target = TARGET) {
  const left = Math.max(0, target - now)
  const s = Math.floor(left / 1000)
  return {
    done: left === 0,
    left,
    days: Math.floor(s / 86400),
    hours: Math.floor(s / 3600) % 24,
    minutes: Math.floor(s / 60) % 60,
    seconds: s % 60,
  }
}
export const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat('es-ES', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
export const fmtDay = (iso: string) =>
  new Intl.DateTimeFormat('es-ES', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso))
export const fmtShort = (iso: string) =>
  new Intl.DateTimeFormat('es-ES', { timeZone: TZ, day: 'numeric', month: 'short' }).format(new Date(iso))
export function ago(iso: string, now = Date.now()) {
  const m = Math.round((now - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'ahora mismo'
  if (m < 60) return `hace ${m} min`
  if (m < 1440) return `hace ${Math.round(m / 60)} h`
  const d = Math.round(m / 1440)
  return d === 1 ? 'ayer' : `hace ${d} días`
}

/** Corrige un reloj del móvil mal puesto usando la hora del servidor (cabecera Date). */
let skew = 0
export const now = () => Date.now() + skew
export async function calibrateClock() {
  try {
    const t0 = Date.now()
    const r = await fetch('/manifest.webmanifest?hora=' + t0, { method: 'HEAD', cache: 'no-store' })
    const d = r.headers.get('date')
    if (!d) return
    const server = new Date(d).getTime() + 500 + (Date.now() - t0) / 2
    const diff = server - Date.now()
    skew = Math.abs(diff) > 2000 ? diff : 0
  } catch {
    /* sin conexión: se usa el reloj del dispositivo */
  }
}
