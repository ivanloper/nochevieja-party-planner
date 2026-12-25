const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '')
const esc = (s: string) => s.replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n')
/** Evento de calendario con aviso: suena aunque la app esté cerrada. */
export function buildIcs(e: {
  title: string
  start: Date
  minutes?: number
  location?: string
  description?: string
  alarmMinutesBefore: number[]
}) {
  const end = new Date(e.start.getTime() + (e.minutes ?? 30) * 60000)
  const fold = (l: string) => l.replace(/(.{70})(?=.)/gu, '$1\r\n ')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nochevieja Party Planner//ES',
    'BEGIN:VEVENT',
    `UID:${stamp(e.start)}-${e.title.length}@nochevieja`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(e.title)}`,
    ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
    ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
    ...e.alarmMinutesBefore.flatMap(m => [
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(e.title)}`,
      `TRIGGER:-PT${m}M`,
      'END:VALARM',
    ]),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .map(fold)
    .join('\r\n')
}
export function downloadFile(name: string, data: BlobPart, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
