'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { usePlan } from '@/components/app'
import { Btn, Header, Note, Toggle } from '@/components/ui'
import { CATEGORIES } from '@/lib/avisos'
import { friendly } from '@/lib/plan'
import { SILENCED, currentEndpoint, disablePush, enablePush, needsInstall, pushSupported } from '@/lib/push'
import { supabase } from '@/lib/supabase'
import { fmtTime } from '@/lib/time'

type Pref = { category: string; in_app: boolean; push: boolean | null }
type Settings = { pause_until: string | null; group_minutes: number; digest: boolean; urgent: boolean }
const DEFAULTS: Settings = { pause_until: null, group_minutes: 2, digest: false, urgent: true }

export default function NotificationSettings() {
  const { me, eventId, session, toast } = usePlan(),
    owner = me.role === 'owner'
  const [prefs, setPrefs] = useState<Record<string, Pref>>({}),
    [s, setS] = useState<Settings>(DEFAULTS)
  const [on, setOn] = useState<boolean | null>(null),
    [busy, setBusy] = useState(false),
    [problem, setProblem] = useState('')
  const load = useCallback(async () => {
    setOn(!!(await currentEndpoint().catch(() => null)))
    if (!supabase || !session) return
    const [p, st] = await Promise.all([
      supabase.from('notification_preferences').select('category,in_app,push').eq('member_id', me.id),
      supabase
        .from('notification_settings')
        .select('pause_until,group_minutes,digest,urgent')
        .eq('member_id', me.id)
        .maybeSingle(),
    ])
    if (p.data) setPrefs(Object.fromEntries(p.data.map(x => [x.category, x as Pref])))
    if (st.data) setS(st.data as Settings)
  }, [session, me.id])
  useEffect(() => {
    void load()
  }, [load])

  const save = async (table: string, row: object, undo: () => void) => {
    const { error } = await supabase!.from(table).upsert({ member_id: me.id, event_id: eventId, ...row })
    if (error) {
      undo()
      toast(friendly(error.message), { bad: true })
    }
  }
  // Quien participa recibe por defecto todo salvo las aportaciones; quien organiza, todo
  const byDefault = (c: string) => owner || c !== 'aportaciones'
  const value = (c: string) => ({ in_app: prefs[c]?.in_app ?? true, push: prefs[c]?.push ?? byDefault(c) })
  const change = (c: string, patch: Partial<{ in_app: boolean; push: boolean }>) => {
    const before = prefs,
      next: Pref = { category: c, in_app: patch.in_app ?? value(c).in_app, push: prefs[c]?.push ?? null }
    if (patch.push !== undefined) next.push = patch.push === byDefault(c) ? null : patch.push
    setPrefs({ ...prefs, [c]: next })
    void save('notification_preferences', next, () => setPrefs(before))
  }
  const tune = (patch: Partial<Settings>) => {
    const before = s,
      next = { ...s, ...patch }
    setS(next)
    void save('notification_settings', next, () => setS(before))
  }
  const activate = async () => {
    setBusy(true)
    setProblem('')
    const r = await enablePush()
    setBusy(false)
    setOn(r === 'ok')
    if (r === 'denegado')
      setProblem(
        'Este móvil tiene bloqueadas las notificaciones de la app. Actívalas en los ajustes del navegador o del sistema y vuelve a probar.',
      )
    else if (r === 'no-disponible')
      setProblem(
        'Este dispositivo no permite ahora mismo las notificaciones con la app cerrada. Los avisos siguen llegando dentro de la app.',
      )
    else if (r === 'ok') toast('Notificaciones activadas en este dispositivo')
  }
  const test = async () => {
    const { error } = await supabase!.rpc('test_notification', { p_event: eventId })
    toast(error ? friendly(error.message) : 'Enviada. Debería sonar en unos segundos', { bad: !!error })
  }
  const paused = !!s.pause_until && new Date(s.pause_until).getTime() > Date.now()
  const Check = ({ label, checked, set }: { label: string; checked: boolean; set: (v: boolean) => void }) => (
    <label className="grid min-h-11 w-14 shrink-0 place-items-center">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={e => set(e.target.checked)}
        className="size-6 accent-[#b5283d]"
      />
    </label>
  )

  return (
    <>
      <Header back="/ajustes/" title="Notificaciones" sub="Qué te avisa y cómo." />
      {!session ? (
        <div className="mx-5 mt-5 lg:mx-0">
          <Note>Las notificaciones necesitan el plan conectado.</Note>
        </div>
      ) : (
        <div className="space-y-6 px-5 pt-5 lg:px-0">
          <section className="tarjeta space-y-3 p-4" aria-label="En este dispositivo">
            <h2 className="font-bold">En este dispositivo</h2>
            {needsInstall() ? (
              <Note>
                En iPhone o iPad hay que instalar la app primero: abre esta página en Safari, pulsa <b>Compartir</b>,
                elige <b>Añadir a pantalla de inicio</b>, ábrela desde el icono y vuelve aquí.
              </Note>
            ) : !pushSupported() ? (
              <Note>Este navegador no puede recibir avisos con la app cerrada. Dentro de la app los verás igual.</Note>
            ) : on ? (
              <>
                <p className="font-semibold text-pino">Notificaciones activadas.</p>
                <Btn full onClick={() => void test()}>
                  Enviar notificación de prueba
                </Btn>
                <Btn
                  kind="soft"
                  full
                  onClick={async () => {
                    localStorage.setItem(SILENCED, '1')
                    await disablePush()
                    setOn(false)
                  }}
                >
                  Desactivar en este dispositivo
                </Btn>
              </>
            ) : (
              <>
                <p className="text-sm text-gris">Para que te lleguen con la app cerrada.</p>
                <Btn full disabled={busy || on === null} onClick={() => void activate()}>
                  {busy ? 'Activando…' : 'Activar notificaciones'}
                </Btn>
              </>
            )}
            {problem && (
              <div role="alert">
                <Note tone="red">{problem}</Note>
              </div>
            )}
            <p className="text-[13px] text-gris">
              Cada móvil u ordenador se activa por separado. Al cerrar su sesión en{' '}
              <Link href="/ajustes/?v=seguridad" className="font-semibold text-granate">
                Seguridad
              </Link>{' '}
              deja de recibir avisos.
            </p>
          </section>

          <section aria-label="Qué quieres saber">
            <h2 className="mb-2 font-bold">Qué quieres saber</h2>
            <div className="tarjeta divide-y divide-borde/70 px-3">
              <div className="flex items-center justify-end py-2 text-[12px] font-bold text-gris">
                <span className="w-14 text-center">En la app</span>
                <span className="w-14 text-center">Móvil</span>
              </div>
              {CATEGORIES.filter(([k]) => owner || k !== 'admin').map(([k, t, h]) => (
                <div key={k} className="flex items-center py-1">
                  <span className="min-w-0 flex-1 pr-2">
                    <b className="block text-[15px] leading-tight">{t}</b>
                    {h && !owner && <span className="text-[12.5px] text-gris">{h}</span>}
                  </span>
                  <Check label={`${t}: en la app`} checked={value(k).in_app} set={v => change(k, { in_app: v })} />
                  <Check label={`${t}: en el móvil`} checked={value(k).push} set={v => change(k, { push: v })} />
                </div>
              ))}
            </div>
          </section>

          <section className="tarjeta divide-y divide-borde/70 px-4" aria-label="Cómo llegan">
            <Toggle
              on={s.urgent}
              onChange={urgent => tune({ urgent })}
              label="Avisos prioritarios al momento"
              hint="Quien se une y lo que te encargan llega enseguida, aunque estés en silencio."
            />
            <Toggle
              on={s.digest}
              onChange={digest => tune({ digest })}
              label="Resumen de actividad"
              hint="Junta todo lo demás en un solo aviso."
            />
            <label className="block py-3">
              <span className="mb-1.5 block text-sm font-semibold">Agrupar lo repetitivo cada</span>
              <select
                className="campo"
                value={s.group_minutes}
                onChange={e => tune({ group_minutes: Number(e.target.value) })}
              >
                {[...new Set([0, 2, 10, 30, 60, s.group_minutes])]
                  .sort((a, b) => a - b)
                  .map(m => (
                    <option key={m} value={m}>
                      {m === 0 ? 'No agrupar' : `${m} minutos`}
                    </option>
                  ))}
              </select>
            </label>
          </section>

          <section className="tarjeta space-y-3 p-4" aria-label="Silenciar">
            <h2 className="font-bold">Silenciar un rato</h2>
            {paused ? (
              <>
                <p className="text-sm">
                  En silencio hasta las <b>{fmtTime(s.pause_until!)}</b>.
                </p>
                <Btn kind="soft" full onClick={() => tune({ pause_until: null })}>
                  Volver a avisar
                </Btn>
              </>
            ) : (
              <div className="flex flex-wrap gap-2">
                {[1, 8, 24].map(h => (
                  <Btn
                    key={h}
                    kind="soft"
                    onClick={() => tune({ pause_until: new Date(Date.now() + h * 36e5).toISOString() })}
                  >
                    {h} {h === 1 ? 'hora' : 'horas'}
                  </Btn>
                ))}
              </div>
            )}
            <p className="text-[13px] text-gris">Lo silenciado no suena, pero queda en tus avisos.</p>
          </section>
        </div>
      )}
    </>
  )
}
