'use client'
import { useEffect, useState } from 'react'
import { BellRing, CalendarDays, Clock, Copy, ExternalLink, MapPin, Pencil, Phone } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import {
  ActionBar,
  btn,
  Btn,
  Empty,
  Field,
  Header,
  Icon3D,
  Photo,
  RoundBtn,
  Segmented,
  Sheet,
  Stats,
} from '@/components/ui'
import { insert, update } from '@/lib/db'
import { buildIcs, downloadFile } from '@/lib/ics'
import { TZ, fmtDay, fmtShort, fmtTime, utcToZonedInput, zonedToUtc } from '@/lib/time'
import { mapSearch, tel } from '@/content/places'
export default function Stay() {
  const { event, eventId, me, toast } = usePlan(),
    owner = me.role === 'owner',
    acc = useRows('accommodation'),
    a = acc.find(x => x.id === event.accommodation_id) ?? acc[0]
  const [edit, setEdit] = useState(false),
    [f, setF] = useState({ name: '', address: '', phone: '', i: '', o: '' }),
    [tab, setTab] = useState<'estancia' | 'consejos'>('estancia')
  useEffect(() => {
    if (edit)
      setF({
        name: a?.name ?? '',
        address: a?.address ?? '',
        phone: a?.phone ?? '',
        i: a?.checkin_at ? utcToZonedInput(a.checkin_at) : '',
        o: a?.checkout_at ? utcToZonedInput(a.checkout_at) : '',
      })
  }, [edit]) // eslint-disable-line
  const bad = !!f.i && !!f.o && f.o <= f.i
  const save = async () => {
    const v = {
      name: f.name.trim(),
      address: f.address.trim(),
      phone: f.phone.trim(),
      checkin_at: f.i ? zonedToUtc(f.i, TZ).toISOString() : null,
      checkout_at: f.o ? zonedToUtc(f.o, TZ).toISOString() : null,
    }
    if (a) await update('accommodation', a.id, v)
    else await insert('accommodation', { id: crypto.randomUUID(), event_id: eventId, ...v })
    setEdit(false)
    toast('Alojamiento guardado')
  }
  const remind = (kind: 'Entrada' | 'Salida', at: string) => {
    downloadFile(
      `recordatorio-${kind.toLowerCase()}.ics`,
      buildIcs({
        title: `${kind} en el alojamiento`,
        start: new Date(at),
        location: a!.address,
        description: a!.name + (a!.phone ? ` · ${a!.phone}` : ''),
        alarmMinutesBefore: [120, 30],
      }),
      'text/calendar;charset=utf-8',
    )
    toast('Abre el archivo para añadirlo a tu calendario')
  }
  const nights =
    a?.checkin_at && a.checkout_at
      ? Math.round((new Date(a.checkout_at).getTime() - new Date(a.checkin_at).getTime()) / 864e5)
      : 0
  const form = (
    <Sheet
      open={edit}
      onClose={() => setEdit(false)}
      title="Alojamiento"
      footer={
        <Btn full disabled={!f.name.trim() || bad} onClick={() => void save()}>
          Guardar
        </Btn>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre">
          <input
            className="campo"
            maxLength={160}
            value={f.name}
            onChange={e => setF({ ...f, name: e.target.value })}
          />
        </Field>
        <Field label="Dirección">
          <textarea
            className="campo"
            rows={2}
            maxLength={300}
            value={f.address}
            onChange={e => setF({ ...f, address: e.target.value })}
          />
        </Field>
        <Field label="Teléfono">
          <input
            type="tel"
            className="campo"
            maxLength={40}
            value={f.phone}
            onChange={e => setF({ ...f, phone: e.target.value })}
          />
        </Field>
        <Field label="Entrada (hora de la fiesta)">
          <input
            type="datetime-local"
            className="campo"
            value={f.i}
            onChange={e => setF({ ...f, i: e.target.value })}
          />
        </Field>
        <Field label="Salida" hint={bad ? 'La salida tiene que ser posterior a la entrada.' : undefined}>
          <input
            type="datetime-local"
            className="campo"
            value={f.o}
            onChange={e => setF({ ...f, o: e.target.value })}
          />
        </Field>
      </div>
    </Sheet>
  )
  if (!a)
    return (
      <>
        <Header back title="Alojamiento" />
        <div className="mt-6">
          <Empty e="🏠" title="Todavía no hay alojamiento">
            {owner && (
              <Btn className="mt-3" onClick={() => setEdit(true)}>
                Añadirlo
              </Btn>
            )}
          </Empty>
        </div>
        {form}
      </>
    )
  return (
    <>
      <Header
        back
        title={a.name}
        sub={
          <span className="flex items-start gap-1.5">
            <MapPin size={16} className="mt-0.5 shrink-0" />
            {a.address}
          </span>
        }
        actions={
          owner && (
            <RoundBtn label="Editar alojamiento" onClick={() => setEdit(true)}>
              <Pencil size={18} />
            </RoundBtn>
          )
        }
      />
      <div className="px-5 lg:px-0">
        <Photo k="salon" alt="" className="mt-4 h-60 w-full rounded-[22px] lg:h-[400px]" />
        <div className="mt-3">
          <Stats
            items={[
              {
                icon: <CalendarDays size={20} />,
                text:
                  a.checkin_at && a.checkout_at
                    ? `${fmtShort(a.checkin_at)} al ${fmtShort(a.checkout_at)}`
                    : 'Sin fechas',
              },
              { icon: <Clock size={20} />, text: a.checkin_at ? `Desde las ${fmtTime(a.checkin_at)}` : 'Sin hora' },
              {
                icon: <BellRing size={20} />,
                text: nights ? `${nights} ${nights === 1 ? 'noche' : 'noches'}` : 'Sin definir',
              },
            ]}
          />
        </div>
        <div className="mt-5 lg:max-w-md">
          <Segmented
            label="Contenido"
            value={tab}
            onChange={setTab}
            options={[
              ['estancia', 'Estancia'],
              ['consejos', 'Al llegar'],
            ]}
          />
        </div>
        {tab === 'estancia' ? (
          <div className="mt-5 space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
            {(
              [
                ['Entrada', a.checkin_at, '🔑'],
                ['Salida', a.checkout_at, '🧳'],
              ] as const
            ).map(
              ([k, at, e]) =>
                at && (
                  <div key={k} className="tarjeta flex items-center gap-3 p-3.5">
                    <Icon3D e={e} size={44} />
                    <div className="flex-1">
                      <b>
                        {k}: {fmtTime(at)}
                      </b>
                      <p className="text-[13px] text-gris first-letter:uppercase">{fmtDay(at)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remind(k, at)}
                      className="min-h-11 rounded-full bg-arena px-4 text-sm font-semibold"
                    >
                      Recordarme
                    </button>
                  </div>
                ),
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(a.address)
                  toast('Dirección copiada')
                } catch {
                  toast('No se ha podido copiar', { bad: true })
                }
              }}
              className="tarjeta flex min-h-16 w-full items-center gap-3 p-3.5 text-left font-semibold"
            >
              <Copy size={20} />
              Copiar dirección
            </button>
            <a
              href={mapSearch(a.address)}
              target="_blank"
              rel="noreferrer"
              className="tarjeta flex min-h-16 items-center gap-3 p-3.5 font-semibold"
            >
              <ExternalLink size={20} />
              Abrir en Google Maps
            </a>
          </div>
        ) : (
          <ul className="tarjeta mt-5 divide-y divide-borde/70">
            {[
              ['🔑', 'Confirma antes cómo se recogen las llaves y qué hora límite hay.'],
              ['📷', 'Haz fotos del estado al entrar: evita malentendidos con la fianza.'],
              ['🍳', 'Mira qué menaje hay: sartenes, copas, sacacorchos y platos suficientes.'],
              ['📺', 'Comprueba que la tele funciona antes de las campanadas.'],
              ['🔇', 'Pregunta por las normas de ruido. En un edificio hay vecinos durmiendo.'],
              ['🚿', 'Localiza el cuadro eléctrico, el agua caliente y la calefacción.'],
            ].map(([e, t]) => (
              <li key={t} className="flex items-center gap-3 p-3.5">
                <Icon3D e={e} size={34} />
                <span className="text-[15px]">{t}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ActionBar>
        {a.phone && (
          <a href={tel(a.phone)} className={btn('soft') + ' flex-1'}>
            <Phone size={18} />
            Llamar
          </a>
        )}
        <a href={mapSearch(a.address)} target="_blank" rel="noreferrer" className={btn('primary') + ' flex-1'}>
          <MapPin size={18} />
          Cómo llegar
        </a>
      </ActionBar>
      {form}
    </>
  )
}
