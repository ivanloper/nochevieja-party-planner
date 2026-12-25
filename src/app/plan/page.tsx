'use client'
import { useEffect, useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { ActionBar, Btn, Empty, Field, Garland, Header, Icon3D, Note, RoundBtn, Sheet } from '@/components/ui'
import { IconPicker } from '@/components/items'
import { insert, remove, restore, update } from '@/lib/db'
import { TZ, fmtDay, fmtTime, utcToZonedInput, zonedToUtc } from '@/lib/time'
import { guess } from '@/lib/icons'
import type { TimelineRow } from '@/lib/types'
import { OLD_YEAR } from '@/party.config'
export default function Plan() {
  const { eventId, toast } = usePlan(),
    list = useRows('timeline').sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    [cur, setCur] = useState<TimelineRow | 'new' | null>(null),
    [f, setF] = useState({ title: '', notes: '', at: '', icon: '' }),
    [pick, setPick] = useState(false)
  useEffect(() => {
    setPick(false)
    if (cur === 'new') setF({ title: '', notes: '', at: `${OLD_YEAR}-12-31T20:00`, icon: '' })
    else if (cur) setF({ title: cur.title, notes: cur.notes, at: utcToZonedInput(cur.starts_at), icon: cur.icon })
  }, [cur])
  const icon = f.icon || guess(f.title, 'fiesta').icon,
    days = [...new Set(list.map(x => fmtDay(x.starts_at)))]
  const save = async () => {
    const v = { title: f.title.trim(), notes: f.notes.trim(), icon, starts_at: zonedToUtc(f.at, TZ).toISOString() }
    if (cur === 'new') await insert('timeline', { id: crypto.randomUUID(), event_id: eventId, done: false, ...v })
    else if (cur) await update('timeline', cur.id, v)
    setCur(null)
  }
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        back
        title="Cronología"
        sub="Las horas son una sugerencia. Toca cualquiera para adaptarla a vuestro plan."
      />
      {days.map(d => (
        <section key={d} className="mt-6 px-5 lg:max-w-3xl lg:px-0">
          <h2 className="mb-3 text-[17px] font-bold first-letter:uppercase">{d}</h2>
          <ol className="relative space-y-3 before:absolute before:top-4 before:bottom-4 before:left-[27px] before:w-0.5 before:bg-oro/60">
            {list
              .filter(x => fmtDay(x.starts_at) === d)
              .map(x => (
                <li key={x.id} className="relative flex items-center gap-3">
                  <span
                    className={`z-10 grid size-14 shrink-0 place-items-center rounded-full border-2 bg-white ${x.done ? 'border-borde opacity-60' : 'border-oro'}`}
                  >
                    <Icon3D e={x.icon} size={34} />
                  </span>
                  <div className={`tarjeta flex min-w-0 flex-1 items-center ${x.done ? '!bg-white/60' : ''}`}>
                    <button type="button" onClick={() => setCur(x)} className="min-w-0 flex-1 px-4 py-3 text-left">
                      <span className="text-sm font-bold text-granate tabular-nums">{fmtTime(x.starts_at)}</span>
                      <span className={`block leading-tight font-semibold ${x.done ? 'text-gris line-through' : ''}`}>
                        {x.title}
                      </span>
                      {x.notes && <span className="mt-0.5 block text-[13px] leading-snug text-gris">{x.notes}</span>}
                    </button>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={x.done}
                      aria-label={x.title}
                      onClick={() => void update('timeline', x.id, { done: !x.done })}
                      className="grid size-13 shrink-0 place-items-center"
                    >
                      <span
                        className={`grid size-7 place-items-center rounded-full border-2 ${x.done ? 'border-granate bg-granate text-white' : 'border-[#cbbfae]'}`}
                      >
                        {x.done && <Check size={16} strokeWidth={3} />}
                      </span>
                    </button>
                  </div>
                </li>
              ))}
          </ol>
        </section>
      ))}
      {!list.length && (
        <div className="mt-6">
          <Empty e="🗓️" title="La cronología está vacía">
            Añade el primer momento de la noche.
          </Empty>
        </div>
      )}
      <div className="mx-5 mt-6 lg:mx-0 lg:max-w-3xl">
        <Note>
          Horas de España peninsular. Consulta en la tele a qué hora empieza la retransmisión de las campanadas.
        </Note>
      </div>
      <ActionBar label="Hecho" value={`${list.filter(x => x.done).length} de ${list.length}`}>
        <Btn onClick={() => setCur('new')}>
          <Plus size={20} />
          Añadir momento
        </Btn>
      </ActionBar>
      <Sheet
        open={!!cur}
        onClose={() => setCur(null)}
        title={cur === 'new' ? 'Nuevo momento' : 'Editar momento'}
        footer={
          <div className="flex gap-3">
            {cur && cur !== 'new' && (
              <RoundBtn
                label="Eliminar"
                className="!size-12 !text-granate"
                onClick={() => {
                  const c = cur
                  void remove('timeline', c.id)
                  setCur(null)
                  toast(`${c.title} eliminado`, { undo: () => void restore('timeline', c.id) })
                }}
              >
                <Trash2 size={19} />
              </RoundBtn>
            )}
            <Btn full disabled={!f.title.trim() || !f.at} onClick={() => void save()}>
              Guardar
            </Btn>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-3">
            <button
              type="button"
              aria-label="Cambiar icono"
              onClick={() => setPick(!pick)}
              className="grid size-[58px] shrink-0 place-items-center rounded-2xl bg-white shadow-suave"
            >
              <Icon3D e={icon} size={40} />
            </button>
            <input
              className="campo text-lg font-semibold"
              aria-label="Qué"
              placeholder="Qué vais a hacer"
              maxLength={120}
              value={f.title}
              onChange={e => setF({ ...f, title: e.target.value })}
            />
          </div>
          {pick && (
            <IconPicker
              value={icon}
              onPick={e => {
                setF({ ...f, icon: e })
                setPick(false)
              }}
            />
          )}
          <Field label="Cuándo">
            <input
              type="datetime-local"
              className="campo"
              value={f.at}
              onChange={e => setF({ ...f, at: e.target.value })}
            />
          </Field>
          <Field label="Notas">
            <textarea
              className="campo"
              rows={2}
              maxLength={500}
              value={f.notes}
              onChange={e => setF({ ...f, notes: e.target.value })}
            />
          </Field>
        </div>
      </Sheet>
    </>
  )
}
