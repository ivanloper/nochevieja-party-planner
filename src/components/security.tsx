'use client'
// Contraseña y sesiones abiertas. La contraseña no se guarda en el dispositivo y el servidor solo conserva su huella.
import { useCallback, useEffect, useId, useState } from 'react'
import Link from 'next/link'
import { Eye, EyeOff, KeyRound, LogOut, Smartphone } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { friendly } from '@/lib/plan'
import { ago, fmtShort } from '@/lib/time'
import type { Session } from '@/lib/types'
import { useApp, usePlan } from './app'
import { Btn, Note } from './ui'

/** Campo de contraseña con botón para verla: en el móvil es fácil equivocarse al escribir. */
export function PasswordInput({
  label,
  hint,
  value,
  onChange,
  autoComplete,
}: {
  label: string
  hint?: string
  value: string
  onChange: (v: string) => void
  autoComplete: 'new-password' | 'current-password'
}) {
  const [show, setShow] = useState(false),
    id = useId()
  // Ni el botón ni la ayuda van dentro de la etiqueta: si no, el campo se llamaría como todo junto
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          className="campo pr-14"
          type={show ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={72}
          aria-describedby={hint ? id + 'h' : undefined}
        />
        <button
          type="button"
          aria-label={show ? 'Ocultar lo escrito' : 'Ver lo escrito'}
          className="absolute inset-y-0 right-1 grid w-12 place-items-center text-gris"
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {hint && (
        <p id={id + 'h'} className="mt-1.5 text-[13px] text-gris">
          {hint}
        </p>
      )}
    </div>
  )
}

/** ¿Tengo contraseña puesta? `null` mientras no se sabe (o sin conexión). */
function useHasPassword() {
  const { session, eventId } = useApp(),
    [has, setHas] = useState<boolean | null>(null)
  useEffect(() => {
    if (!supabase || !session || !eventId) return
    void supabase.rpc('has_password', { p_event: eventId }).then(({ data, error }) => {
      if (!error) setHas(data === true)
    })
  }, [session, eventId])
  return { has, setHas }
}

export function PasswordReminder() {
  const { has } = useHasPassword()
  if (has !== false) return null
  return (
    <div className="mx-5 mt-4 lg:mx-0">
      <Note>
        Aún no tienes contraseña. Sin ella no podrás volver a entrar si cambias de móvil o cierras sesión.{' '}
        <Link href="/ajustes/?v=seguridad" className="font-bold underline">
          Poner mi contraseña
        </Link>
      </Note>
    </div>
  )
}

export function Password() {
  const { me, eventId, toast, session } = usePlan(),
    { has, setHas } = useHasPassword()
  const [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  const save = async () => {
    setBusy(true)
    setErr('')
    const { error } = await supabase!.rpc('set_password', { p_event: eventId, p_password: password })
    if (error) setErr(friendly(error.message))
    else {
      setPassword('')
      setHas(true)
      toast('Contraseña guardada')
    }
    setBusy(false)
  }
  if (!session) return <Note>Para poner tu contraseña, conecta primero el plan.</Note>
  return (
    <form
      className="space-y-3"
      onSubmit={e => {
        e.preventDefault()
        void save()
      }}
    >
      <p className="text-sm">
        Con tu usuario <b>@{me.username}</b> y tu contraseña vuelves a entrar en cualquier móvil. No la compartas: ni
        quien organiza puede verla.
      </p>
      <PasswordInput
        label="Contraseña nueva"
        hint="Mínimo 6 caracteres."
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
      />
      {err && (
        <div role="alert">
          <Note tone="red">{err}</Note>
        </div>
      )}
      <Btn type="submit" full disabled={busy || has === null || password.length < 6}>
        <KeyRound size={18} />
        {busy ? 'Guardando…' : has ? 'Cambiar contraseña' : 'Guardar contraseña'}
      </Btn>
    </form>
  )
}

export function useSessions(memberId?: string) {
  const { eventId, session } = useApp(),
    [list, setList] = useState<Session[] | null>(null)
  const load = useCallback(async () => {
    if (!supabase || !session || !eventId) return
    let q = supabase
      .from('participant_sessions')
      .select('*')
      .eq('event_id', eventId)
      .is('revoked_at', null)
      .order('last_seen_at', { ascending: false })
    if (memberId) q = q.eq('member_id', memberId)
    const { data, error } = await q
    if (!error) setList((data ?? []) as Session[])
  }, [eventId, session, memberId])
  useEffect(() => {
    void load()
  }, [load])
  return { list, load }
}

/** Dispositivos con la sesión abierta. Cada persona ve los suyos; quien organiza, también los de los demás. */
export function Sessions({ memberId }: { memberId: string }) {
  const { eventId, me, session, toast } = usePlan(),
    { list, load } = useSessions(memberId)
  const mine = memberId === me.id,
    current = session?.user.id
  const run = async (call: PromiseLike<{ error: { message: string } | null }>, done: string) => {
    const { error } = await call
    if (error) toast(friendly(error.message), { bad: true })
    else {
      toast(done)
      await load()
    }
  }
  if (!list)
    return <p className="text-sm text-gris">{session ? 'Consultando las sesiones…' : 'El plan no está conectado.'}</p>
  if (!list.length) return <p className="text-sm text-gris">No hay ningún dispositivo con la sesión abierta.</p>
  const others = list.filter(s => s.auth_user_id !== current)
  return (
    <div className="space-y-2">
      <ul className="tarjeta divide-y divide-borde/70">
        {list.map(s => {
          const here = s.auth_user_id === current
          return (
            <li key={s.id} data-testid="sesion" className="flex min-h-16 items-center gap-3 px-3.5 py-2">
              <Smartphone size={20} className="shrink-0 text-gris" />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[15px]">{s.device_name || 'Dispositivo'}</b>
                <span className="text-[13px] text-gris">
                  {here ? 'Este dispositivo' : `Visto ${ago(s.last_seen_at)}`} · caduca el {fmtShort(s.expires_at)}
                </span>
              </span>
              {!here && (
                <button
                  type="button"
                  className="min-h-11 text-sm font-semibold text-granate"
                  onClick={() => void run(supabase!.rpc('revoke_session', { p_session: s.id }), 'Sesión cerrada')}
                >
                  Cerrar
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {mine && others.length > 0 && (
        <Btn
          kind="soft"
          full
          onClick={() =>
            void run(
              supabase!.rpc('revoke_other_sessions', { p_event: eventId }),
              'Se han cerrado los demás dispositivos',
            )
          }
        >
          <LogOut size={18} />
          Cerrar las demás sesiones
        </Btn>
      )}
    </div>
  )
}
