'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useApp } from '@/components/app'
import { PasswordInput } from '@/components/security'
import { AvatarPicker } from '@/components/profile'
import { Avatar, Btn, Field, Garland, Note } from '@/components/ui'
import { getMeta, saveImage, update } from '@/lib/db'
import { friendly, joinInfo, registerMember, usernameFrom, type JoinInfo } from '@/lib/plan'

/** Apuntarse con el enlace compartido: apodo, contraseña y, si se quiere, personaje o foto. */
export default function SignUp() {
  const r = useRouter(),
    { ready, me, toast } = useApp()
  const [info, setInfo] = useState<JoinInfo | null | undefined>(undefined),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false)
  const [nick, setNick] = useState(''),
    [password, setPassword] = useState('')
  const [avatar, setAvatar] = useState(''),
    [pic, setPic] = useState<Blob | null>(null),
    [pick, setPick] = useState(false)
  useEffect(() => {
    void joinInfo().then(setInfo, e => {
      setInfo(null)
      setErr(friendly((e as Error).message))
    })
  }, [])
  const enter = async () => {
    setBusy(true)
    setErr('')
    try {
      await registerMember(info!.event_id, nick, password)
      const e = (await getMeta<string>('event'))!,
        m = (await getMeta<string>('member:' + e))!
      if (pic) await update('members', m, { avatar: await saveImage(e, 'avatares', pic) })
      else if (avatar) await update('members', m, { avatar })
      toast(`¡Ya estás dentro, ${nick.trim()}!`)
      r.replace('/mi/')
    } catch (e) {
      setErr(friendly((e as Error).message))
      setBusy(false)
    }
  }
  const open = info && info.places > 0 && !(ready && me)
  return (
    <main className="mx-auto min-h-dvh max-w-[520px] pb-10">
      <Garland className="h-16" />
      <div className="px-6 pt-3">
        <img src="/bola.webp" alt="" width={100} className="balancea mx-auto" />
        <h1 className="mt-4 text-center font-gala text-[36px] leading-[1.08] font-semibold">Apúntate a la fiesta</h1>
        {info === undefined ? (
          <p className="mt-3 text-center text-gris">Un momento…</p>
        ) : ready && me ? (
          <div className="mt-5 space-y-3">
            <Note>Este móvil ya está dentro como {me.display_name}.</Note>
            <Link
              href="/"
              className="flex min-h-14 items-center justify-center rounded-full bg-granate px-5 font-semibold text-white shadow-boton"
            >
              Continuar
            </Link>
          </div>
        ) : !open ? (
          <div className="mt-5">
            <Note>
              {info ? 'Ya estáis todos: no quedan plazas.' : 'Las inscripciones están cerradas.'} Si crees que es un
              error, habla con quien organiza.
            </Note>
          </div>
        ) : (
          <form
            className="entrar mt-2"
            onSubmit={e => {
              e.preventDefault()
              void enter()
            }}
          >
            <p className="mb-5 text-center text-gris">
              {info.name} · {info.places === 1 ? 'Queda 1 plaza' : `Quedan ${info.places} plazas`}
            </p>
            <div className="space-y-4">
              <Field label="Tu nombre o apodo" hint="Así te verá el resto.">
                <input
                  className="campo"
                  value={nick}
                  maxLength={40}
                  autoComplete="nickname"
                  onChange={e => setNick(e.target.value)}
                />
              </Field>
              {nick.trim() && (
                <p className="text-[13px] text-gris">
                  Tu usuario para volver a entrar será <b>@{usernameFrom(nick)}</b>
                </p>
              )}
              <PasswordInput
                label="Contraseña"
                hint="Mínimo 6 caracteres. La necesitarás si cambias de móvil."
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
              />
            </div>
            <div className="mt-4 text-center">
              <Avatar a={avatar && !avatar.includes('/') ? avatar : '🎅'} size={72} />
              {pick ? (
                <div className="mt-3 text-left">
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
                  className="block w-full min-h-11 text-sm font-semibold text-granate"
                  onClick={() => setPick(true)}
                >
                  Elegir mi personaje o foto
                </button>
              )}
            </div>
            {err && (
              <div role="alert" className="mt-4">
                <Note tone="red">{err}</Note>
              </div>
            )}
            <Btn type="submit" full className="mt-5 min-h-14" disabled={busy || !nick.trim() || password.length < 6}>
              {busy ? 'Apuntando…' : 'Apuntarme'}
            </Btn>
          </form>
        )}
        {info === null && err && (
          <div role="alert" className="mt-4">
            <Note tone="red">{err}</Note>
          </div>
        )}
        <div className="mt-4 space-y-2">
          <Link
            href="/acceder/"
            className="flex min-h-12 items-center justify-center rounded-full bg-white px-5 font-semibold shadow-suave"
          >
            Ya me apunté: entrar
          </Link>
          <Link
            href="/bienvenida/"
            className="flex min-h-11 items-center justify-center text-sm font-semibold text-gris"
          >
            Volver
          </Link>
        </div>
      </div>
    </main>
  )
}
