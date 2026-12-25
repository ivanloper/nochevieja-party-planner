'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { createPlan, enterAsGuest, friendly, planExists, recoverPlan, type Profile } from '@/lib/plan'
import { saveImage, setMeta, update, getMeta } from '@/lib/db'
import { useApp } from '@/components/app'
import { ProfileForm } from '@/components/profile'
import { Btn, Field, Garland, Icon3D, Note, Stepper, Toggle } from '@/components/ui'
import { PARTY } from '@/party.config'
/** Alta del plan: solo para quien organiza. Los demás entran con su invitación. */
export default function Enter() {
  const r = useRouter(),
    { ready, session, toast } = useApp()
  const [step, setStep] = useState<'perfil' | 'fiesta'>('perfil'),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  const [p, setP] = useState<Profile>({ display_name: '', avatar: '🎅', diet: 'omnivoro', allergies: '' }),
    [pic, setPic] = useState<Blob | null>(null)
  const [name, setName] = useState(PARTY.name),
    [knows, setKnows] = useState(true),
    [guests, setGuests] = useState(Math.min(8, PARTY.maxGuests)),
    [budget, setBudget] = useState('')
  const [made, setMade] = useState(false)
  useEffect(() => {
    void planExists().then(setMade, () => {})
  }, [])
  useEffect(() => {
    if (supabase && session)
      void recoverPlan().then(found => {
        if (found) r.replace('/')
      })
  }, [session, r])
  useEffect(() => {
    if (ready && !busy) r.replace('/')
  }, [ready]) // eslint-disable-line
  const finish = async () => {
    setBusy(true)
    setErr('')
    try {
      if (supabase) await enterAsGuest()
      await createPlan(
        { ...p, display_name: p.display_name.trim() },
        {
          name: name.trim() || PARTY.name,
          guest_count: knows ? guests : null,
          budget: budget ? Math.max(0, Number(budget.replace(',', '.')) || 0) : null,
        },
      )
      if (pic) {
        const e = (await getMeta<string>('event'))!,
          m = (await getMeta<string>('member:' + e))!
        await update('members', m, { avatar: await saveImage(e, 'avatares', pic) })
      }
      await setMeta('bienvenida', true)
      toast('¡Plan creado! Ahora añade a los participantes')
      r.replace('/organizar/')
    } catch (e) {
      setErr(friendly((e as Error).message))
      setBusy(false)
    }
  }
  return (
    <main className="mx-auto min-h-dvh max-w-[520px] pb-10">
      <Garland className="h-16" />
      <div className="px-6 pt-3">
        <img src="/bola.webp" alt="" width={92} className="balancea mx-auto" />
        {err && (
          <div role="alert" className="mt-4">
            <Note tone="red">{err}</Note>
          </div>
        )}
        {made && !busy ? (
          <div className="entrar mt-4 space-y-3 text-center">
            <h1 className="font-gala text-[36px] leading-[1.08] font-semibold">El plan ya está creado</h1>
            <p className="text-gris">Solo hay un plan y no se puede crear otro. Entra en el vuestro.</p>
            <Link
              href="/unirse/"
              className="flex min-h-14 items-center justify-center rounded-full bg-granate px-5 font-semibold text-white shadow-boton"
            >
              Tengo mi invitación
            </Link>
            <Link
              href="/acceder/"
              className="flex min-h-12 items-center justify-center rounded-full bg-white px-5 font-semibold shadow-suave"
            >
              Entrar con mi usuario y código
            </Link>
          </div>
        ) : (
          step === 'perfil' && (
            <form
              className="entrar mt-4"
              onSubmit={e => {
                e.preventDefault()
                if (p.display_name.trim()) {
                  setErr('')
                  setStep('fiesta')
                } else setErr('Escribe tu nombre o apodo para seguir.')
              }}
            >
              <h1 className="text-center font-gala text-[36px] leading-[1.08] font-semibold">Organizas tú</h1>
              <div className="my-4">
                <Note>
                  ¿Te han invitado? No crees un plan nuevo:{' '}
                  <Link href="/unirse/" className="font-bold underline">
                    entra con tu invitación
                  </Link>
                  .
                </Note>
              </div>
              <ProfileForm
                p={p}
                set={setP}
                onPhoto={b => {
                  setPic(b)
                  toast('Foto lista: la verás al terminar')
                }}
              />
              <Btn type="submit" full className="mt-6 min-h-14">
                Continuar
              </Btn>
            </form>
          )
        )}
        {!made && step === 'fiesta' && (
          <form
            className="entrar mt-4"
            onSubmit={e => {
              e.preventDefault()
              void finish()
            }}
          >
            <h1 className="mb-5 text-center font-gala text-[36px] leading-[1.08] font-semibold">Vuestra fiesta</h1>
            <div className="space-y-5">
              <Field label="Nombre del plan">
                <input className="campo" value={name} maxLength={80} onChange={e => setName(e.target.value)} />
              </Field>
              <div className="tarjeta px-4 py-2">
                <Toggle
                  on={knows}
                  onChange={setKnows}
                  label="Ya sé cuántos seremos"
                  hint="Sirve para calcular uvas y raciones. Puedes cambiarlo cuando quieras."
                />
                {knows && (
                  <div className="flex items-center justify-between pb-3">
                    <span className="flex items-center gap-2 font-semibold">
                      <Icon3D e="🍇" size={26} />
                      {12 * guests + 12} uvas
                    </span>
                    <Stepper label="Personas" value={guests} onChange={setGuests} max={60} />
                  </div>
                )}
              </div>
              <Field label="Presupuesto en euros (opcional)">
                <input
                  className="campo"
                  inputMode="decimal"
                  value={budget}
                  placeholder="Sin definir"
                  onChange={e => setBudget(e.target.value.replace(/[^\d.,]/g, ''))}
                />
              </Field>
            </div>
            <Btn type="submit" full className="mt-6 min-h-14" disabled={busy}>
              {busy ? 'Preparando…' : 'Crear el plan'}
            </Btn>
            <button
              type="button"
              className="mt-2 min-h-11 w-full text-sm font-semibold text-gris"
              onClick={() => setStep('perfil')}
            >
              Atrás
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
