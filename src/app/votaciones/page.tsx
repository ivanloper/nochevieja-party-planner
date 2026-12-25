'use client'
import { useState } from 'react'
import { Lock, Plus, Trash2 } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { Btn, Empty, Field, Header, RoundBtn, Sheet } from '@/components/ui'
import { insert, remove, restore, update } from '@/lib/db'

export default function Polls() {
  const { me, eventId, nameOf, toast } = usePlan(),
    polls = useRows('polls').sort(
      (a, b) => Number(a.closed) - Number(b.closed) || (b.created_at ?? '').localeCompare(a.created_at ?? ''),
    ),
    votes = useRows('poll_votes')
  const [open, setOpen] = useState(false),
    [q, setQ] = useState(''),
    [opts, setOpts] = useState('')
  const options = opts
    .split('\n')
    .map(o => o.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 8)
  const create = async () => {
    await insert('polls', {
      id: crypto.randomUUID(),
      event_id: eventId,
      question: q.trim(),
      options,
      closed: false,
      created_by: me.id,
    })
    setOpen(false)
    setQ('')
    setOpts('')
    toast('Votación abierta')
  }
  const vote = (poll: string, choice: number) => {
    const mine = votes.find(v => v.poll_id === poll && v.member_id === me.id)
    return mine
      ? update('poll_votes', mine.id, { choice })
      : insert('poll_votes', { id: crypto.randomUUID(), event_id: eventId, poll_id: poll, member_id: me.id, choice })
  }
  return (
    <>
      <Header
        back
        title="Votaciones"
        sub="Una respuesta por persona. Se puede cambiar mientras esté abierta."
        actions={
          <RoundBtn label="Nueva votación" red onClick={() => setOpen(true)}>
            <Plus size={22} />
          </RoundBtn>
        }
      />
      {polls.map(p => {
        const all = votes.filter(v => v.poll_id === p.id),
          mine = all.find(v => v.member_id === me.id),
          own = p.created_by === me.id || me.role === 'owner'
        return (
          <section key={p.id} className="tarjeta mx-5 mt-4 p-4 lg:mx-0">
            <h2 className="font-bold">{p.question}</h2>
            <p className="mb-3 text-[13px] text-gris">
              {nameOf(p.created_by)} · {all.length} {all.length === 1 ? 'voto' : 'votos'}
              {p.closed && ' · Cerrada'}
            </p>
            <ul className="space-y-2">
              {p.options.map((o, i) => {
                const n = all.filter(v => v.choice === i).length,
                  share = all.length ? n / all.length : 0
                return (
                  <li key={i}>
                    <button
                      type="button"
                      disabled={p.closed}
                      aria-pressed={mine?.choice === i}
                      onClick={() => void vote(p.id, i)}
                      className={`relative flex min-h-12 w-full items-center gap-3 overflow-hidden rounded-2xl px-4 text-left font-semibold ${mine?.choice === i ? 'ring-2 ring-granate' : ''} bg-arena`}
                    >
                      <span
                        aria-hidden
                        className="absolute inset-y-0 left-0 bg-[#f9dfe1]"
                        style={{ width: share * 100 + '%' }}
                      />
                      <span className="relative flex-1">{o}</span>
                      <span className="relative text-sm">{n}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {own && (
              <div className="mt-2 flex gap-4">
                <button
                  type="button"
                  className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-granate"
                  onClick={() => void update('polls', p.id, { closed: !p.closed })}
                >
                  <Lock size={15} />
                  {p.closed ? 'Reabrir' : 'Cerrar votación'}
                </button>
                <button
                  type="button"
                  className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-gris"
                  onClick={() => {
                    void remove('polls', p.id)
                    toast('Votación eliminada', { undo: () => void restore('polls', p.id) })
                  }}
                >
                  <Trash2 size={15} />
                  Eliminar
                </button>
              </div>
            )}
          </section>
        )
      })}
      {!polls.length && (
        <div className="mt-6">
          <Empty e="🗳️" title="Nada que votar todavía">
            ¿Qué bebida queréis? ¿A qué hora cenamos?
            <Btn className="mt-3" onClick={() => setOpen(true)}>
              Preguntar al grupo
            </Btn>
          </Empty>
        </div>
      )}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Nueva votación"
        footer={
          <Btn full disabled={!q.trim() || options.length < 2} onClick={() => void create()}>
            Abrir votación
          </Btn>
        }
      >
        <div className="space-y-4">
          <Field label="Pregunta">
            <input
              className="campo"
              maxLength={160}
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="¿Qué menú preferís?"
            />
          </Field>
          <Field label="Opciones, una por línea" hint="Entre dos y ocho.">
            <textarea
              className="campo"
              rows={5}
              value={opts}
              onChange={e => setOpts(e.target.value)}
              placeholder={'Omnívoro\nVegetariano'}
            />
          </Field>
        </div>
      </Sheet>
    </>
  )
}
