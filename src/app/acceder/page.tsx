'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useApp } from '@/components/app'
import { Btn, Field, Garland, Note } from '@/components/ui'
import { PasswordInput } from '@/components/security'
import { friendly, recoverAccess } from '@/lib/plan'
import { supabase } from '@/lib/supabase'

/** Volver a entrar: usuario y contraseña. */
export default function Access() {
  const r = useRouter(),
    { toast } = useApp()
  const [user, setUser] = useState(''),
    [password, setPassword] = useState(''),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false)
  const enter = async () => {
    if (!supabase) {
      setErr('Esta copia de la app no está conectada a ningún servidor.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      await recoverAccess(user.trim().replace(/^@/, ''), password)
      toast('¡Ya estás dentro!')
      r.replace('/')
    } catch (e) {
      setErr(friendly((e as Error).message))
      setBusy(false)
    }
  }
  return (
    <main className="mx-auto min-h-dvh max-w-[520px] pb-10">
      <Garland className="h-16" />
      <div className="px-6 pt-3">
        <img src="/bola.webp" alt="" width={100} className="balancea mx-auto" />
        <form
          className="entrar mt-4"
          onSubmit={e => {
            e.preventDefault()
            void enter()
          }}
        >
          <h1 className="text-center font-gala text-[36px] leading-[1.08] font-semibold">Entrar con mi usuario</h1>
          <p className="mt-2 mb-5 text-center text-gris">Con tu usuario y tu contraseña.</p>
          <div className="space-y-4">
            <Field label="Usuario">
              <input
                className="campo"
                value={user}
                onChange={e => setUser(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="username"
                placeholder="mazapan"
              />
            </Field>
            <PasswordInput label="Contraseña" value={password} onChange={setPassword} autoComplete="current-password" />
          </div>
          {err && (
            <div role="alert" className="mt-4">
              <Note tone="red">{err}</Note>
            </div>
          )}
          <Btn type="submit" full className="mt-5 min-h-14" disabled={busy || !user.trim() || !password}>
            {busy ? 'Comprobando…' : 'Entrar'}
          </Btn>
        </form>
        <div className="mt-4 space-y-3">
          <Note>
            ¿No recuerdas tu usuario o tu contraseña? Habla con quien organiza: puede decirte tu usuario y mandarte una
            invitación para poner otra.
          </Note>
          <Link
            href="/unirse/"
            className="flex min-h-12 items-center justify-center rounded-full bg-white px-5 font-semibold shadow-suave"
          >
            Tengo una invitación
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
