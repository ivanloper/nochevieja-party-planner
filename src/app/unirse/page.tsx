'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { claimInvite, formatCode, friendly, peekInvite, type InvitePeek } from '@/lib/plan'
import { saveImage, update, getMeta } from '@/lib/db'
import { useApp } from '@/components/app'
import { AvatarPicker } from '@/components/profile'
import { PasswordInput } from '@/components/security'
import { Avatar, Btn, Field, Garland, Note } from '@/components/ui'
/** Primer acceso: la persona confirma su usuario, elige su apodo y el dispositivo queda unido a su plaza. */
export default function Join() {
  const r = useRouter(),
    { event, me, toast } = useApp()
  const [code, setCode] = useState(''),
    [inv, setInv] = useState<InvitePeek | null>(null),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false)
  const [nick, setNick] = useState(''),
    [avatar, setAvatar] = useState(''),
    [pic, setPic] = useState<Blob | null>(null),
    [pick, setPick] = useState(false),
    [ios, setIos] = useState(false),
    [password, setPassword] = useState('')
  const look = async (c: string) => {
    if (!supabase) {
      setErr('Esta copia de la app no está conectada a ningún servidor.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const found = await peekInvite(c)
      setInv(found)
      if (found) {
        setAvatar(found.avatar)
        setNick(found.name)
      } else setErr('Este código no vale: ya se ha usado, está anulado o está mal escrito. Pide otro a quien organiza.')
    } catch (e) {
      setErr(friendly((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    setIos(/iP(hone|ad|od)/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches)
    const read = () => {
      const c = formatCode(new URLSearchParams(location.hash.slice(1)).get('c') ?? '')
      if (c) {
        setCode(c)
        void look(c)
      }
    }
    read()
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [])
  const enter = async () => {
    setBusy(true)
    setErr('')
    try {
      await claimInvite(code, nick)
      const e = (await getMeta<string>('event'))!,
        m = (await getMeta<string>('member:' + e))!
      const saved = await supabase!.rpc('set_password', { p_event: e, p_password: password })
      if (pic) await update('members', m, { avatar: await saveImage(e, 'avatares', pic) })
      else if (avatar && avatar !== inv!.avatar) await update('members', m, { avatar })
      history.replaceState(null, '', location.pathname)
      // La invitación ya está usada: si la contraseña no vale, se entra igual y se pone en Ajustes
      toast(
        saved.error
          ? 'Estás dentro, pero pon otra contraseña en Ajustes → Seguridad'
          : `¡Ya estás dentro, ${nick.trim()}!`,
        saved.error ? { bad: true } : undefined,
      )
      r.replace('/mi/')
    } catch (e) {
      setErr(friendly((e as Error).message))
      setBusy(false)
    }
  }
  return (
    <main className="mx-auto min-h-dvh max-w-[520px] pb-10">
      <Garland className="h-16" />
      <div className="px-6 pt-3">
        <img src="/bola.webp" alt="" width={110} className="balancea mx-auto" />
        {!inv ? (
          <form
            className="entrar mt-4"
            onSubmit={e => {
              e.preventDefault()
              void look(code)
            }}
          >
            <h1 className="text-center font-gala text-[36px] leading-[1.08] font-semibold">Tu invitación</h1>
            <p className="mt-2 mb-5 text-center text-gris">
              Escribe el código que te ha enviado quien organiza. No hace falta correo.
            </p>
            <Field label="Código de invitación">
              <input
                className="campo text-center text-2xl font-extrabold tracking-wider uppercase"
                value={code}
                onChange={e => setCode(formatCode(e.target.value))}
                placeholder="XXXX-XXXX-XXXX"
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </Field>
            {err && (
              <div role="alert" className="mt-4">
                <Note tone="red">{err}</Note>
              </div>
            )}
            <Btn type="submit" full className="mt-5 min-h-14" disabled={busy || code.length < 14}>
              {busy ? 'Comprobando…' : 'Continuar'}
            </Btn>
            <Link
              href="/acceder/"
              className="mt-3 flex min-h-12 items-center justify-center rounded-full bg-white px-5 font-semibold shadow-suave"
            >
              Ya entré antes: usuario y código
            </Link>
            <Link
              href="/bienvenida/"
              className="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold text-gris"
            >
              Volver
            </Link>
          </form>
        ) : (
          <form
            className="entrar mt-4 text-center"
            onSubmit={e => {
              e.preventDefault()
              void enter()
            }}
          >
            <Avatar a={avatar.includes('/') ? '🎅' : avatar} size={96} />
            <h1 className="mt-3 font-gala text-[36px] leading-[1.08] font-semibold">Hola, {inv.name}</h1>
            <p className="mt-1.5 text-lg text-gris">{inv.event}</p>
            {event && me && me.username !== inv.username && (
              <div className="mt-4 text-left">
                <Note>
                  En este móvil ya está abierto «{event.name}» como {me.display_name}.
                </Note>
              </div>
            )}
            <div className="tarjeta mt-4 p-4 text-left">
              <p className="text-[13px] text-gris">Tu usuario (no se puede cambiar)</p>
              <p className="text-xl font-extrabold" data-testid="usuario">
                @{inv.username}
              </p>
            </div>
            <div className="mt-4 text-left">
              <Field label="Tu apodo" hint="Así te verá el resto. Podrás cambiarlo cuando quieras.">
                <input
                  className="campo"
                  value={nick}
                  maxLength={40}
                  autoComplete="nickname"
                  onChange={e => setNick(e.target.value)}
                />
              </Field>
            </div>
            <div className="mt-4 text-left">
              <PasswordInput
                label="Contraseña"
                hint="Mínimo 6 caracteres. La necesitarás si cambias de móvil."
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
              />
            </div>
            {pick ? (
              <div className="mt-5 text-left">
                <AvatarPicker
                  value={avatar}
                  onChange={a => {
                    setAvatar(a)
                    setPic(null)
                  }}
                  onPhoto={b => {
                    setPic(b)
                    setPick(false)
                    toast('Foto lista: la verás al entrar')
                  }}
                />
              </div>
            ) : (
              <button
                type="button"
                className="mt-3 min-h-11 text-sm font-semibold text-granate"
                onClick={() => setPick(true)}
              >
                Elegir mi personaje o foto
              </button>
            )}
            {ios && (
              <div className="mt-3 text-left">
                <Note>
                  En iPhone, si quieres la app en tu pantalla de inicio, instálala antes (Compartir → «Añadir a pantalla
                  de inicio»), ábrela desde allí y escribe el código <b>{code}</b>.
                </Note>
              </div>
            )}
            {err && (
              <div role="alert" className="mt-4 text-left">
                <Note tone="red">{err}</Note>
              </div>
            )}
            <Btn type="submit" full className="mt-5 min-h-14" disabled={busy || !nick.trim() || password.length < 6}>
              {busy ? 'Entrando…' : `Entrar como ${nick.trim() || inv.name}`}
            </Btn>
            <button
              type="button"
              className="mt-2 min-h-11 text-sm font-semibold text-gris"
              onClick={() => {
                setInv(null)
                setCode('')
                history.replaceState(null, '', location.pathname)
              }}
            >
              No soy {inv.name}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
