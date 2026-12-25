'use client'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { BellRing, CalendarPlus, ChevronRight, Volume2 } from 'lucide-react'
import { SYNC_LABEL, usePending, usePlan, useSync } from '@/components/app'
import { useAlarm, type AlarmPrefs } from '@/components/alarm'
import { Connect } from '@/components/invite'
import { Password, Sessions } from '@/components/security'
import { ProfileForm } from '@/components/profile'
import { Avatar, Btn, Field, Garland, Header, Icon3D, Note, Sheet, Stepper, Toggle } from '@/components/ui'
import { db, rows, saveImage, setMeta, update } from '@/lib/db'
import { SYNC_TABLES } from '@/lib/types'
import { sync } from '@/lib/sync'
import { buildIcs, downloadFile } from '@/lib/ics'
import { ALARM_AT, fmtDay, fmtTime } from '@/lib/time'
import { currentEndpoint, enablePush, pushSupported, type PushResult } from '@/lib/push'
import { supabase } from '@/lib/supabase'
import { useUnread } from '@/lib/avisos'
import { carillon, unlockAudio } from '@/lib/sound'
import { friendly, signOutHere, type Profile } from '@/lib/plan'
import { grapes } from '@/lib/menu'
import { NEW_YEAR, OLD_YEAR, PARTY } from '@/party.config'
type Open = '' | 'perfil' | 'fiesta' | 'seguridad' | 'aviso' | 'cuenta' | 'instalar' | 'salir'
const Line = ({
  e,
  t,
  s,
  onClick,
  href,
}: {
  e: string
  t: string
  s?: ReactNode
  onClick?: () => void
  href?: string
}) => {
  const c = 'flex min-h-[72px] w-full items-center gap-3.5 px-4 py-3 text-left',
    b = (
      <>
        <Icon3D e={e} size={38} />
        <span className="min-w-0 flex-1">
          <b className="block leading-tight">{t}</b>
          {s && <span className="mt-0.5 block text-[13px] leading-snug text-gris">{s}</span>}
        </span>
        <ChevronRight size={20} className="shrink-0 text-gris" />
      </>
    )
  return (
    <li>
      {href ? (
        <Link href={href} className={c}>
          {b}
        </Link>
      ) : (
        <button type="button" className={c} onClick={onClick}>
          {b}
        </button>
      )}
    </li>
  )
}
const Group = ({ t, children }: { t: string; children: ReactNode }) => (
  <section className="mt-6 px-5 lg:px-0">
    <h2 className="mb-2 font-bold">{t}</h2>
    <ul className="tarjeta divide-y divide-borde/70 overflow-hidden">{children}</ul>
  </section>
)
export default function Page() {
  return (
    <Suspense>
      <Settings />
    </Suspense>
  )
}
function Settings() {
  const { me, event, eventId, members, people, session, toast, canInstall, install, calm, setCalm } = usePlan(),
    { state } = useSync(),
    { waiting, failed } = usePending(),
    alarm = useAlarm(),
    unread = useUnread()
  const asked = useSearchParams().get('v'),
    [open, setOpen] = useState<Open>(asked === 'seguridad' ? 'seguridad' : ''),
    [standalone, setStandalone] = useState(false),
    close = () => setOpen('')
  useEffect(() => {
    setStandalone(
      matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone,
    )
  }, [])
  const owner = me.role === 'owner'
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header title="Ajustes" sub="Tu cuenta, el grupo y la app." />
      <div className="lg:grid lg:grid-cols-2 lg:gap-x-8">
        <div>
          <section className="mt-5 px-5 lg:px-0" aria-label="Mi cuenta">
            <h2 className="mb-2 font-bold">Mi cuenta</h2>
            <div className="tarjeta p-4">
              <div className="flex items-center gap-4">
                <Avatar a={me.avatar} size={70} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-xl">{me.display_name}</b>
                  <span className="text-sm text-gris">
                    {me.diet === 'vegetariano' ? 'Vegetariano' : 'Omnívoro'}
                    {me.allergies && ` · ${me.allergies}`}
                  </span>
                </span>
              </div>
              <dl className="mt-3 divide-y divide-borde/70 text-sm">
                {(
                  [
                    ['Usuario', me.username ? `@${me.username}` : 'Se asigna al conectar'],
                    ['Apodo', me.display_name],
                    ['Evento', event.name],
                    ['Estado', owner ? 'Organizas tú' : 'Participante'],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex min-h-11 items-center justify-between gap-3">
                    <dt className="text-gris">{k}</dt>
                    <dd className="truncate font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <Btn kind="soft" full className="mt-2" onClick={() => setOpen('perfil')}>
                Editar apodo y foto
              </Btn>
            </div>
          </section>
          <Group t="La fiesta">
            <Line e="🧑‍🤝‍🧑" t="Participantes" s={`${members.length} personas en el plan`} href="/participantes/" />
            {owner && (
              <Line e="🗝️" t="Organizar e invitar" s="Añadir personas e invitaciones individuales" href="/organizar/" />
            )}
            <Line
              e="🎉"
              t="Datos de la fiesta"
              s={`${event.name} · ${people} ${people === 1 ? 'persona' : 'personas'} · ${grapes(people, event.grape_reserve)} uvas`}
              onClick={() => setOpen('fiesta')}
            />
            <Line e="🏠" t="Alojamiento" href="/alojamiento/" />
          </Group>
          <Group t="Avisos">
            <Line e="🔔" t="Avisos del grupo" s={unread ? `${unread} sin leer` : 'Lo que va pasando'} href="/avisos/" />
            <Line e="📳" t="Notificaciones" s="Qué te avisa y en qué móvil" href="/ajustes/notificaciones/" />
            <Line
              e="⏰"
              t="Aviso de medianoche"
              s={alarm.on ? 'Activado para las 23:50 del 31 de diciembre' : 'Desactivado'}
              onClick={() => setOpen('aviso')}
            />
          </Group>
        </div>
        <div>
          <Group t="Mis datos">
            <Line e="🎒" t="Mi actividad" s="Lo que quieres, llevas, has comprado y tus tareas" href="/mi/" />
            <Line e="📝" t="Mis listas" href="/listas/" />
            <Line e="🛍️" t="Catálogo" href="/catalogo/" />
            <Line e="🕰️" t="Actividad del grupo" href="/actividad/" />
          </Group>
          <Group t="Cuenta y datos">
            <Line
              e="🔐"
              t="Seguridad"
              s="Tu contraseña y los dispositivos con tu sesión"
              onClick={() => setOpen('seguridad')}
            />
            <Line
              e="📡"
              t="Guardado y copia de seguridad"
              s={`${SYNC_LABEL[state]}${waiting ? ` · ${waiting} por enviar` : ''}${failed ? ` · ${failed} con problemas` : ''}`}
              onClick={() => setOpen('cuenta')}
            />
          </Group>
          <Group t="Aplicación">
            <Line
              e="📱"
              t="Instalar aplicación"
              s={standalone ? 'Ya está instalada' : 'Ponla en tu pantalla de inicio'}
              onClick={() => (canInstall ? void install() : setOpen('instalar'))}
            />
            <li className="px-4">
              <Toggle
                on={calm}
                onChange={setCalm}
                label="Decoración en calma"
                hint="Para la nieve y el parpadeo de las luces."
              />
            </li>
            <Line e="📘" t="Manual" s="Vídeos cortos y guía paso a paso" href="/manual/" />
            <Line e="✨" t="Ver la bienvenida" href="/bienvenida/" />
            <Line e="👋" t="Cerrar sesión en este móvil" onClick={() => setOpen('salir')} />
          </Group>
        </div>
      </div>
      <p className="mx-5 mt-6 text-center text-[13px] text-gris">
        {PARTY.name}. Iconos Fluent Emoji de Microsoft. Fotos de Unsplash.
      </p>
      <ProfileSheet open={open === 'perfil'} onClose={close} />
      <PartySheet open={open === 'fiesta'} onClose={close} />
      <Sheet open={open === 'seguridad'} onClose={close} title="Seguridad">
        <div className="space-y-5 pb-2">
          <section className="space-y-2">
            <h3 className="font-bold">Contraseña</h3>
            <Password />
          </section>
          <section className="space-y-2">
            <h3 className="font-bold">Dispositivos con tu sesión</h3>
            <Sessions memberId={me.id} />
          </section>
          <Btn kind="ghost" full onClick={() => setOpen('salir')}>
            Cerrar sesión en este móvil
          </Btn>
        </div>
      </Sheet>
      <AlarmSheet open={open === 'aviso'} onClose={close} />
      <Sheet open={open === 'cuenta'} onClose={close} title="Guardado y copia de seguridad">
        <div className="space-y-5">
          <div className="tarjeta p-4">
            <p className="flex items-center gap-2 font-bold">
              <span className={`size-2.5 rounded-full ${state === 'sincronizado' ? 'bg-pino' : 'bg-oro'}`} />
              {SYNC_LABEL[state]}
            </p>
            <p className="mt-1 text-sm text-gris">
              {session
                ? waiting
                  ? `${waiting} cambios guardados en este móvil, pendientes de enviar.`
                  : 'Todo está guardado en este móvil y en la base de datos.'
                : 'Todo está guardado en este móvil. Conecta el plan para tener copia en la base de datos.'}
            </p>
            {session && (
              <button
                type="button"
                className="mt-1 min-h-11 text-sm font-semibold text-granate"
                onClick={() => void sync()}
              >
                Sincronizar ahora
              </button>
            )}
          </div>
          <Failed />
          {!session && <Connect />}
          <Btn
            kind="soft"
            full
            onClick={async () => {
              const d: Record<string, unknown> = { exportado: new Date().toISOString() }
              for (const t of SYNC_TABLES)
                d[t] = t === 'events' ? [event] : await rows(t).where('event_id').equals(eventId).toArray()
              downloadFile(`nochevieja-${NEW_YEAR}-copia.json`, JSON.stringify(d, null, 2), 'application/json')
              toast('Copia descargada')
            }}
          >
            Descargar una copia de los datos
          </Btn>
        </div>
      </Sheet>
      <Sheet open={open === 'instalar'} onClose={close} title="Instalar aplicación">
        {standalone ? (
          <p className="pb-4 text-lg">Ya la estás usando instalada.</p>
        ) : (
          <div className="space-y-5 pb-2 text-[15px] leading-relaxed">
            <div>
              <b className="block text-base">En iPhone o iPad</b>Abre esta página en Safari, pulsa el botón Compartir y
              elige «Añadir a pantalla de inicio».
            </div>
            <div>
              <b className="block text-base">En Android</b>Abre el menú del navegador, arriba a la derecha, y elige
              «Instalar aplicación» o «Añadir a pantalla de inicio».
            </div>
            <div>
              <b className="block text-base">En el ordenador</b>Con Chrome o Edge, pulsa el icono de instalar que
              aparece en la barra de direcciones.
            </div>
          </div>
        )}
      </Sheet>
      <Sheet
        open={open === 'salir'}
        onClose={close}
        title="Cerrar sesión"
        footer={
          <div className="flex gap-3">
            <Btn kind="soft" onClick={close}>
              Cancelar
            </Btn>
            <Btn full onClick={() => void signOutHere()}>
              Cerrar y borrar de este móvil
            </Btn>
          </div>
        }
      >
        <div className="space-y-3">
          <p>Se borrarán los datos de la app en este móvil.</p>
          {(!session || waiting > 0 || failed > 0) && (
            <Note tone="red">
              {!session
                ? 'Este plan solo existe aquí: si sigues, se perderá. Conéctalo o descarga una copia antes.'
                : `Hay ${waiting + failed} cambios sin enviar que se perderían.`}
            </Note>
          )}
          {session && (
            <Note tone="red">
              Para volver a entrar necesitarás tu usuario{me.username ? ` (@${me.username})` : ''} y tu contraseña.{' '}
              {owner
                ? 'Organizas tú: comprueba en Seguridad que tienes contraseña antes de cerrar.'
                : 'Si no la has puesto, hazlo en Seguridad antes de cerrar.'}
            </Note>
          )}
        </div>
      </Sheet>
    </>
  )
}
function Failed() {
  const l = useLiveQuery(() => db.outbox.filter(o => !!o.failed).toArray()) ?? []
  if (!l.length) return null
  return (
    <div className="tarjeta p-4">
      <p className="font-bold">No se han podido enviar {l.length} cambios</p>
      <ul className="mt-1 list-disc pl-5 text-sm text-gris">
        {[...new Set(l.map(o => friendly(o.failed!)))].slice(0, 3).map(m => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <Btn
          full
          onClick={async () => {
            await db.outbox.bulkPut(l.map(({ failed: _, ...o }) => o))
            void sync()
          }}
        >
          Reintentar
        </Btn>
        <Btn
          kind="soft"
          onClick={async () => {
            await db.outbox.bulkDelete(l.map(o => o.seq!))
            void sync()
          }}
        >
          Descartar
        </Btn>
      </div>
    </div>
  )
}
function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, eventId, toast } = usePlan(),
    [p, setP] = useState<Profile>(me)
  useEffect(() => {
    if (open) setP({ display_name: me.display_name, avatar: me.avatar, diet: me.diet, allergies: me.allergies })
  }, [open]) // eslint-disable-line
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Tu perfil"
      footer={
        <Btn
          full
          disabled={!p.display_name.trim()}
          onClick={() => {
            void update('members', me.id, {
              avatar: p.avatar,
              diet: p.diet,
              allergies: p.allergies.trim(),
              display_name: p.display_name.trim(),
            })
            toast('Perfil guardado')
            onClose()
          }}
        >
          Guardar
        </Btn>
      }
    >
      <ProfileForm
        p={p}
        set={setP}
        onPhoto={async b => {
          const avatar = await saveImage(eventId, 'avatares', b)
          setP(x => ({ ...x, avatar }))
        }}
      />
    </Sheet>
  )
}
function PartySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { event, members, me, toast } = usePlan(),
    [f, setF] = useState({ name: '', auto: true, guests: 1, budget: '', reserve: 12, days: 90 })
  useEffect(() => {
    if (open)
      setF({
        name: event.name,
        auto: event.guest_count == null,
        guests: event.guest_count ?? members.length,
        budget: event.budget == null ? '' : String(event.budget).replace('.', ','),
        reserve: event.grape_reserve,
        days: event.session_days ?? 90,
      })
  }, [open]) // eslint-disable-line
  const n = f.auto ? members.length : f.guests
  if (me.role !== 'owner')
    return (
      <Sheet open={open} onClose={onClose} title="Datos de la fiesta">
        <div className="space-y-3 pb-2">
          <p className="text-lg font-bold">{event.name}</p>
          <p className="flex items-center gap-2">
            <Icon3D e="🍇" size={30} />
            {grapes(event.guest_count ?? members.length, event.grape_reserve)} uvas en total
          </p>
          {event.budget != null && (
            <p>Presupuesto: {event.budget.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}</p>
          )}
          <Note>Estos datos los cambia quien organiza.</Note>
        </div>
      </Sheet>
    )
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Datos de la fiesta"
      footer={
        <Btn
          full
          disabled={!f.name.trim()}
          onClick={() => {
            void update('events', event.id, {
              name: f.name.trim(),
              guest_count: f.auto ? null : f.guests,
              budget: f.budget ? Math.max(0, Number(f.budget.replace(',', '.')) || 0) : null,
              grape_reserve: f.reserve,
              session_days: f.days,
            })
            toast('Datos guardados')
            onClose()
          }}
        >
          Guardar
        </Btn>
      }
    >
      <div className="space-y-5">
        <Field label="Nombre del plan">
          <input className="campo" maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
        </Field>
        <div className="tarjeta px-4 py-1">
          <Toggle
            on={!f.auto}
            onChange={v => setF({ ...f, auto: !v })}
            label="Fijar cuántos seremos"
            hint={f.auto ? `Ahora se cuentan las personas del plan: ${members.length}.` : undefined}
          />
          {!f.auto && (
            <div className="flex items-center justify-between pb-3">
              <span className="font-semibold">Personas</span>
              <Stepper label="Personas" value={f.guests} max={60} onChange={guests => setF({ ...f, guests })} />
            </div>
          )}
        </div>
        <div className="flex items-center justify-between">
          <span className="font-semibold">Uvas de reserva</span>
          <Stepper
            label="Uvas de reserva"
            min={0}
            max={200}
            value={f.reserve}
            onChange={reserve => setF({ ...f, reserve })}
          />
        </div>
        <div className="flex items-center gap-3 rounded-[20px] bg-[#e9f0dc] p-3.5">
          <Icon3D e="🍇" size={42} />
          <p>
            <b>{grapes(n, f.reserve)} uvas en total</b>
            <span className="block text-sm">
              12 × {n} y {f.reserve} de reserva
            </span>
          </p>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">La sesión caduca tras</span>
          <select className="campo" value={f.days} onChange={e => setF({ ...f, days: Number(e.target.value) })}>
            {[...new Set([7, 30, 90, 180, 365, f.days])]
              .sort((a, b) => a - b)
              .map(d => (
                <option key={d} value={d}>
                  {d} días sin usar la app
                </option>
              ))}
          </select>
          <span className="mt-1 block text-[13px] text-gris">
            Ninguna caduca antes del 15 de enero de {NEW_YEAR}. Las ya abiertas conservan su fecha: para cortar una, usa
            «Organizar e invitar».
          </span>
        </label>
        <Field label="Presupuesto (€)">
          <input
            className="campo"
            inputMode="decimal"
            placeholder="Sin definir"
            value={f.budget}
            onChange={e => setF({ ...f, budget: e.target.value.replace(/[^\d.,]/g, '') })}
          />
        </Field>
      </div>
    </Sheet>
  )
}
function AlarmSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = usePlan(),
    prefs = useAlarm(),
    [push, setPush] = useState<'' | PushResult>(''),
    [busy, setBusy] = useState(false),
    at = new Date(ALARM_AT),
    iso = at.toISOString()
  const set = (p: Partial<AlarmPrefs>) => setMeta('alarma', { ...prefs, ...p })
  useEffect(() => {
    if (open && pushSupported())
      void navigator.serviceWorker
        .getRegistration()
        .then(r => r?.pushManager.getSubscription())
        .then(s => {
          if (s) setPush('ok')
        })
  }, [open])
  const toggle = async (on: boolean) => {
    await set({ on })
    if (on) {
      await unlockAudio()
      setBusy(true)
      setPush(await enablePush())
      setBusy(false)
    } else setPush('')
    // La suscripción la comparten los avisos del grupo: aquí solo se quita el de medianoche
    const endpoint = await currentEndpoint().catch(() => null)
    if (endpoint) await supabase?.from('push_subscriptions').update({ midnight: on }).eq('endpoint', endpoint)
  }
  const local = new Date(ALARM_AT).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  return (
    <Sheet open={open} onClose={onClose} title="Aviso de medianoche">
      <div className="space-y-4">
        <div className="flex items-center gap-4 rounded-[22px] bg-granate p-4 text-white">
          <Icon3D e="🔔" size={64} />
          <div>
            <b className="text-3xl tabular-nums">{fmtTime(iso)}</b>
            <p className="text-sm text-white/90 first-letter:uppercase">{fmtDay(iso)}</p>
            {local !== fmtTime(iso) && <p className="text-sm">En tu móvil: {local}</p>}
          </div>
        </div>
        <div className="tarjeta divide-y divide-borde px-4">
          <Toggle
            on={prefs.on}
            onChange={v => void toggle(v)}
            label="Activar el aviso"
            hint="Suena cuando faltan diez minutos y muestra la cuenta atrás en grande."
          />
          <Toggle
            on={prefs.chimes}
            onChange={v => void set({ chimes: v })}
            label="Doce campanadas a las 00:00"
            hint="Apágalo si vais a seguirlas por la tele."
          />
        </div>
        {prefs.on && (
          <p role="status" className="flex items-start gap-2 text-sm">
            <BellRing size={18} className="mt-0.5 shrink-0 text-granate" />
            <span>
              {busy
                ? 'Activando las notificaciones…'
                : push === 'ok'
                  ? 'También recibirás una notificación aunque la app esté cerrada.'
                  : push === 'denegado'
                    ? 'Las notificaciones están bloqueadas en el navegador. El aviso sonará si tienes la app abierta.'
                    : 'Sonará si tienes la app abierta. Las notificaciones con la app cerrada no están disponibles en este dispositivo ahora mismo.'}
            </span>
          </p>
        )}
        <Btn
          full
          onClick={async () => {
            if (await unlockAudio()) {
              carillon()
              toast('Así sonará. Sube el volumen esa noche')
            } else toast('El navegador ha bloqueado el sonido', { bad: true })
          }}
        >
          <Volume2 size={19} />
          Probar sonido
        </Btn>
        <Btn
          kind="white"
          full
          onClick={() => {
            downloadFile(
              'ultimos-diez-minutos.ics',
              buildIcs({
                title: `¡Últimos 10 minutos de ${OLD_YEAR}! Prepara las uvas`,
                start: at,
                minutes: 10,
                description: 'Uvas en la mano, copas llenas y la tele puesta.',
                alarmMinutesBefore: [0, 5],
              }),
              'text/calendar;charset=utf-8',
            )
            toast('Abre el archivo para añadirlo al calendario')
          }}
        >
          <CalendarPlus size={19} />
          Añadir la alarma al calendario
        </Btn>
        <Note>
          Ningún móvil permite que una web cerrada haga sonar una alarma. Para no fallar, deja la app abierta esa noche
          y añade también el aviso al calendario.
        </Note>
      </div>
    </Sheet>
  )
}
