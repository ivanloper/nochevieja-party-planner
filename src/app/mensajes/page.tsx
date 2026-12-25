'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Heart, Shuffle, Trash2 } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { Avatar, btn, Btn, Empty, Field, Garland, Header, Icon3D, Segmented, Sheet, Toggle } from '@/components/ui'
import { COMPLIMENT_IDEAS, randomInt } from '@/content/games'
import { insert, remove, restore } from '@/lib/db'
import { ago } from '@/lib/time'
import type { Compliment, Member } from '@/lib/types'
export default function Messages() {
  const { me, members, eventId, everyone, nameOf, toast } = usePlan(),
    all = useRows('compliments').sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')),
    others = members.filter(m => m.id !== me.id)
  const [to, setTo] = useState<Member | null>(null),
    [text, setText] = useState(''),
    [anon, setAnon] = useState(false),
    [tab, setTab] = useState<'mios' | 'todos'>('todos'),
    [one, setOne] = useState<Compliment | null>(null)
  const list = tab === 'mios' ? all.filter(c => c.to_member === me.id) : all
  const send = async () => {
    if (!to || !text.trim()) return
    await insert('compliments', {
      id: crypto.randomUUID(),
      event_id: eventId,
      to_member: to.id,
      from_member: anon ? null : me.id,
      message: text.trim(),
    })
    toast(`Mensaje para ${to.display_name} guardado`)
    setTo(null)
    setText('')
  }
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        back
        title="Mensajes bonitos"
        sub="Lo que piensas de alguien y casi nunca dices. Esta noche es la excusa."
      />
      {others.length ? (
        <section className="mt-5">
          <h2 className="mb-3 px-5 font-bold lg:px-0">¿A quién se lo dices?</h2>
          <div className="sin-barra flex gap-4 overflow-x-auto px-5 pb-2 lg:flex-wrap lg:px-0">
            {others.map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => setTo(m)}
                className="pulsar w-[76px] shrink-0 text-center"
              >
                <Avatar a={m.avatar} size={68} />
                <span className="mt-1 block truncate text-sm font-semibold">{m.display_name}</span>
                <span className="text-[13px] text-gris">
                  {all.filter(c => c.to_member === m.id).length || 'Ninguno'}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="mt-6">
          <Empty e="🧑‍🤝‍🧑" title="Aún estás a solas en el plan">
            Invita a los demás para poder dejarles un mensaje.
            <Link href="/participantes/" className={btn('primary') + ' mt-4'}>
              Ver participantes
            </Link>
          </Empty>
        </div>
      )}
      {all.length > 0 && (
        <>
          <div className="mt-5 flex items-center gap-3 px-5 lg:px-0">
            <div className="flex-1 lg:max-w-md">
              <Segmented
                label="Mostrar"
                value={tab}
                onChange={setTab}
                options={[
                  ['todos', 'Del grupo'],
                  ['mios', 'Para mí'],
                ]}
              />
            </div>
          </div>
          <div className="mt-4 px-5 lg:px-0">
            <Btn kind="white" full onClick={() => setOne(list[randomInt(list.length)])} disabled={!list.length}>
              <Shuffle size={18} />
              Leer uno al azar en voz alta
            </Btn>
          </div>
          <ul className="mt-4 grid grid-cols-1 gap-3 px-5 lg:grid-cols-2 lg:px-0">
            {list.map(c => {
              const t = everyone.find(m => m.id === c.to_member)
              return (
                <li key={c.id} className="tarjeta relative overflow-hidden p-4">
                  <Heart aria-hidden size={90} className="absolute -right-5 -bottom-6 fill-[#fbe4e7] text-[#fbe4e7]" />
                  <div className="relative flex items-start gap-3">
                    <Avatar a={t?.avatar} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-gris">
                        Para <b className="text-tinta">{t?.display_name ?? 'alguien'}</b>
                      </p>
                      <p className="mt-1 text-[17px] leading-snug font-medium break-words">{c.message}</p>
                      <p className="mt-2 text-[13px] text-gris">
                        {c.from_member ? `De ${nameOf(c.from_member)}` : 'Anónimo'} · {ago(c.created_at!)}
                      </p>
                    </div>
                    {(c.from_member === me.id || c.to_member === me.id || me.role === 'owner') && (
                      <button
                        type="button"
                        aria-label="Eliminar mensaje"
                        onClick={() => {
                          void remove('compliments', c.id)
                          toast('Mensaje eliminado', { undo: () => void restore('compliments', c.id) })
                        }}
                        className="-mt-2 -mr-2 grid size-11 place-items-center text-gris"
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          {!list.length && (
            <p className="py-8 text-center text-gris">Todavía no hay ninguno para ti. Seguro que está al caer.</p>
          )}
        </>
      )}
      <Sheet
        open={!!to}
        onClose={() => setTo(null)}
        title={`Para ${to?.display_name ?? ''}`}
        footer={
          <Btn full disabled={!text.trim()} onClick={() => void send()}>
            Enviar mensaje
          </Btn>
        }
      >
        <div className="space-y-5">
          <Field label="Tu mensaje">
            <textarea
              autoFocus
              className="campo text-lg"
              rows={4}
              maxLength={400}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Gracias por…"
            />
          </Field>
          <div>
            <span className="mb-2 block text-sm font-semibold">Si no te salen las palabras</span>
            <div className="space-y-2">
              {COMPLIMENT_IDEAS.slice(0, 5).map(i => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setText(i)}
                  className="block min-h-11 w-full rounded-2xl bg-white px-4 py-2.5 text-left text-[15px] shadow-suave"
                >
                  {i}
                </button>
              ))}
            </div>
          </div>
          <div className="tarjeta px-4">
            <Toggle
              on={anon}
              onChange={setAnon}
              label="Enviar sin firmar"
              hint="Nadie del grupo verá quién lo ha escrito."
            />
          </div>
        </div>
      </Sheet>
      <Sheet open={!!one} onClose={() => setOne(null)} title="En voz alta">
        {one && (
          <div className="py-4 text-center">
            <Avatar a={everyone.find(m => m.id === one.to_member)?.avatar} size={110} />
            <p className="mt-3 text-lg text-gris">
              Para <b className="text-tinta">{nameOf(one.to_member)}</b>
            </p>
            <p className="mt-3 text-2xl leading-snug font-bold">{one.message}</p>
            <Icon3D e="💌" size={60} className="mx-auto mt-5" />
          </div>
        )}
      </Sheet>
    </>
  )
}
