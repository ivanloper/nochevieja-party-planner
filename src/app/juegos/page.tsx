'use client'
import { useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Camera, Dices, Plus, Shuffle, X } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { Avatar, btn, Btn, Garland, Header, Icon3D, Note, Segmented, Sheet, Toggle } from '@/components/ui'
import { AvatarPicker } from '@/components/profile'
import type { DiceHandle } from '@/components/dice'
import { FACES, PACKS, PARTY_GAMES, pickChallenge, randomInt, type Pack } from '@/content/games'
import { insert, remove, restore, update } from '@/lib/db'
import { AVATARS } from '@/lib/icons'
import { unlockAudio } from '@/lib/sound'
import { ago } from '@/lib/time'
import type { Player } from '@/lib/types'
import { NEW_YEAR, OLD_YEAR } from '@/party.config'
const Loading = () => <div className="grid h-full place-items-center text-white/80">Sacando los dados…</div>
const Tray = dynamic(
  () =>
    import('@/components/dice').then(m => {
      const D = m.Dice
      return function Tray({ handle }: { handle: React.RefObject<DiceHandle | null> }) {
        return <D ref={handle} className="absolute inset-0" />
      }
    }),
  { ssr: false, loading: Loading },
)
type Result = { id: string; face: number; n: number; who: Player; raw: string; text: string }
export default function Games() {
  const { eventId, members, toast } = usePlan(),
    players = useRows('game_players').sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id)),
    rolls = useRows('game_rolls').sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
  const [tab, setTab] = useState<'dados' | 'fiesta'>('dados'),
    [pack, setPack] = useState<Pack>('despedir'),
    [soft, setSoft] = useState(false),
    [name, setName] = useState(''),
    [face, setFace] = useState<Player | null>(null)
  const [busy, setBusy] = useState(false),
    [res, setRes] = useState<Result | null>(null),
    [adult, setAdult] = useState(false),
    [ask, setAsk] = useState(false),
    dice = useRef<DiceHandle>(null),
    used = useRef(new Set<string>()),
    last = useRef('')
  const add = async (n: string, avatar?: string) => {
    n = n.trim().slice(0, 40)
    if (!n) return
    if (players.some(p => p.name.toLowerCase() === n.toLowerCase())) {
      toast(`${n} ya está jugando`)
      return
    }
    await insert('game_players', {
      id: crypto.randomUUID(),
      event_id: eventId,
      name: n,
      avatar: avatar ?? AVATARS.filter(a => !players.some(p => p.avatar === a))[randomInt(12)] ?? '🎅',
      sort_order: Math.max(0, ...players.map(p => p.sort_order)) + 1,
    })
    setName('')
  }
  const roll = async () => {
    if (busy || players.length < 2) return
    setBusy(true)
    setRes(null)
    void unlockAudio()
    // Con tres o más, no repite la misma persona dos veces seguidas
    const pool = players.length > 2 ? players.filter(p => p.id !== last.current) : players,
      who = pool[randomInt(pool.length)],
      n = players.indexOf(who) + 1,
      f = randomInt(6) + 1
    const c = pickChallenge(
      pack,
      f,
      who.name,
      players.filter(p => p.id !== who.id).map(p => p.name),
      used.current,
      soft,
    )
    used.current.add(c.raw)
    last.current = who.id
    await dice.current?.roll(f, n, players.length)
    const id = crypto.randomUUID()
    await insert('game_rolls', {
      id,
      event_id: eventId,
      player_name: who.name,
      mode: pack,
      dice: f,
      player_number: n,
      challenge: c.text,
      result: 'pendiente',
    })
    setRes({ id, face: f, n, who, ...c })
    setBusy(false)
  }
  const finish = (result: 'hecho' | 'pasa') => {
    if (res) void update('game_rolls', res.id, { result })
    setRes(null)
  }
  const score = players
      .map(p => ({ p, n: rolls.filter(r => r.player_name === p.name && r.result === 'hecho').length }))
      .sort((a, b) => b.n - a.n),
    free = members.filter(m => !players.some(p => p.name.toLowerCase() === m.display_name.toLowerCase())),
    F = res && FACES[res.face - 1]
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        back
        title="Juegos y retos"
        sub={`Para despedir ${OLD_YEAR} con risas y estrenar ${NEW_YEAR} con ganas.`}
      />
      <div className="mt-5 px-5 lg:max-w-md lg:px-0">
        <Segmented
          label="Juego"
          value={tab}
          onChange={setTab}
          options={[
            ['dados', 'Dados y retos'],
            ['fiesta', 'Juegos de beber'],
          ]}
        />
      </div>
      {tab === 'dados' ? (
        <div className="lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
          <div>
            <div className="mt-5 grid grid-cols-3 gap-2 px-5 lg:px-0" role="group" aria-label="Mazo">
              {PACKS.map(p => (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={pack === p.key}
                  onClick={() => (p.key === 'atrevidos' && !adult ? setAsk(true) : setPack(p.key))}
                  className={`pulsar flex flex-col items-center gap-1.5 rounded-[20px] p-3 text-center ${pack === p.key ? 'bg-granate text-white shadow-boton' : 'bg-white shadow-suave'}`}
                >
                  <Icon3D e={p.icon} size={42} />
                  <b className="text-[14px] leading-tight">{p.title}</b>
                </button>
              ))}
            </div>
            <p className="mt-2 px-5 text-sm text-gris lg:px-0">{PACKS.find(p => p.key === pack)!.text}</p>
            <div className="relative mx-5 mt-4 h-[330px] overflow-hidden rounded-[26px] border-[7px] border-[#7a4a22] bg-[radial-gradient(circle_at_50%_40%,#087c59,#0f3f28_75%)] shadow-[0_16px_36px_-14px_rgb(60_30_10/.6),inset_0_0_40px_rgb(0_0_0/.45)] lg:mx-0 lg:h-[430px]">
              <Tray handle={dice} />
              <Garland className="absolute inset-x-0 top-0 h-14" />
              <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[13px] font-medium text-white/90">
                {busy ? '¡Ahí van!' : 'Rojo: tipo de prueba · Dorado: a quién le toca'}
              </div>
            </div>
            <div className="mt-4 px-5 lg:px-0">
              <Btn full className="min-h-15 text-lg" disabled={busy || players.length < 2} onClick={() => void roll()}>
                <Dices size={24} />
                {busy ? 'Rodando…' : 'Lanzar los dados'}
              </Btn>
              {players.length < 2 && (
                <p className="mt-2 text-center text-sm text-gris">Añade al menos dos personas para empezar.</p>
              )}
            </div>
            <div className="tarjeta mx-5 mt-4 px-4 lg:mx-0">
              <Toggle on={soft} onChange={setSoft} label="Sin alcohol" hint="Cambia los sorbos por gestos y deseos." />
            </div>
          </div>
          <div>
            <section className="mt-7 px-5 lg:mt-5 lg:px-0">
              <h2 className="mb-3 text-[19px] font-bold">Quién juega</h2>
              <form
                className="flex gap-2"
                onSubmit={e => {
                  e.preventDefault()
                  void add(name)
                }}
              >
                <input
                  className="campo"
                  aria-label="Nombre de quien juega"
                  placeholder="Escribe un nombre"
                  maxLength={40}
                  value={name}
                  onChange={e => setName(e.target.value)}
                />
                <Btn type="submit" aria-label="Añadir jugador" className="!px-4" disabled={!name.trim()}>
                  <Plus size={22} />
                </Btn>
              </form>
              {free.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {free.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void add(m.display_name, m.avatar)}
                      className="flex min-h-11 items-center gap-2 rounded-full bg-arena pr-4 pl-1.5 text-sm font-semibold"
                    >
                      <Avatar a={m.avatar} size={32} />
                      {m.display_name}
                      <Plus size={15} className="text-granate" />
                    </button>
                  ))}
                </div>
              )}
              {players.length > 0 && (
                <ol className="tarjeta mt-3 divide-y divide-borde/70">
                  {players.map((p, i) => (
                    <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                      <span className="grid size-9 place-items-center rounded-xl bg-[#e3b860] text-lg font-extrabold text-[#5a0a1b]">
                        {i + 1}
                      </span>
                      <button type="button" aria-label={`Cambiar el personaje de ${p.name}`} onClick={() => setFace(p)}>
                        <Avatar a={p.avatar} size={42} />
                      </button>
                      <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                      <span className="text-sm text-gris">
                        {(n => `${n} ${n === 1 ? 'hecho' : 'hechos'}`)(score.find(s => s.p.id === p.id)!.n)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Quitar a ${p.name}`}
                        className="grid size-11 place-items-center text-gris"
                        onClick={() => {
                          void remove('game_players', p.id)
                          toast(`${p.name} deja de jugar`, { undo: () => void restore('game_players', p.id) })
                        }}
                      >
                        <X size={18} />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            {score[0]?.n > 0 && (
              <div className="mx-5 mt-4 flex items-center gap-3 rounded-[20px] bg-[#f6ead2] p-3.5 lg:mx-0">
                <Icon3D e="🏆" size={44} />
                <p>
                  <b>
                    {score
                      .filter(s => s.n === score[0].n)
                      .map(s => s.p.name)
                      .join(' y ')}
                  </b>{' '}
                  {score.filter(s => s.n === score[0].n).length > 1 ? 'van' : 'va'} en cabeza con {score[0].n}{' '}
                  {score[0].n === 1 ? 'reto' : 'retos'}.
                </p>
              </div>
            )}
            {rolls.length > 0 && (
              <section className="mt-6 px-5 lg:px-0">
                <h2 className="mb-2 font-bold">Últimas tiradas</h2>
                <ul className="tarjeta divide-y divide-borde/70">
                  {rolls.slice(0, 6).map(r => (
                    <li key={r.id} className="flex items-center gap-3 p-3">
                      <Icon3D e={FACES[r.dice - 1].icon} size={32} />
                      <p className="flex-1 text-sm leading-snug">
                        {r.challenge}
                        <span className="block text-[13px] text-gris">
                          {r.player_name} ·{' '}
                          {r.result === 'hecho' ? 'hecho' : r.result === 'pasa' ? 'ha pasado' : 'pendiente'} ·{' '}
                          {ago(r.created_at!)}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      ) : (
        <Party />
      )}
      <div className="mx-5 mt-6 lg:mx-0">
        <Note>
          Juegos para mayores de 18. Un sorbo puede ser de cualquier bebida, nadie está obligado a nada y, si bebes, no
          conduzcas.
        </Note>
      </div>
      <Sheet
        open={!!res}
        onClose={() => setRes(null)}
        title={F?.title ?? ''}
        footer={
          <div className="flex gap-3">
            <Btn kind="soft" onClick={() => finish('pasa')}>
              Paso
            </Btn>
            <Btn full onClick={() => finish('hecho')}>
              Reto hecho
            </Btn>
          </div>
        }
      >
        {res && F && (
          <div className="pb-2 text-center">
            <div className="flex items-center justify-center gap-3">
              <span className="rounded-2xl bg-granate px-4 py-2 font-bold text-white">Dado: {res.face}</span>
              <span className="rounded-2xl bg-[#e3b860] px-4 py-2 font-bold text-[#5a0a1b]">Persona: {res.n}</span>
            </div>
            <div className="relative mx-auto mt-5 w-fit">
              <Avatar a={res.who.avatar} size={104} />
              <Icon3D e={F.icon} size={50} className="hecho absolute -right-4 -bottom-2" />
            </div>
            <p className="mt-3 text-2xl font-extrabold">{res.who.name}</p>
            <p className="mt-3 text-xl leading-snug font-medium">{res.text}</p>
            {res.face === 4 && (
              <Link
                href={`/fotos/?hacer=1&reto=${encodeURIComponent(res.text.slice(0, 190))}`}
                className={btn('white') + ' mt-5'}
                onClick={() => finish('hecho')}
              >
                <Camera size={19} />
                Abrir la cámara
              </Link>
            )}
            {res.face === 5 && (
              <Link href="/mensajes/" className={btn('white') + ' mt-5'}>
                Dejarlo por escrito
              </Link>
            )}
          </div>
        )}
      </Sheet>
      <Sheet
        open={ask}
        onClose={() => setAsk(false)}
        title="Retos atrevidos"
        footer={
          <div className="flex gap-3">
            <Btn kind="soft" onClick={() => setAsk(false)}>
              Ahora no
            </Btn>
            <Btn
              full
              onClick={() => {
                setAdult(true)
                setPack('atrevidos')
                setAsk(false)
              }}
            >
              Somos mayores de edad
            </Btn>
          </div>
        }
      >
        <div className="flex items-center gap-4">
          <Icon3D e="🔥" size={72} />
          <p className="leading-snug">
            Preguntas y pruebas con un punto picante. Son solo para personas adultas, y cualquiera puede decir «Paso»
            sin explicaciones.
          </p>
        </div>
      </Sheet>
      <Sheet open={!!face} onClose={() => setFace(null)} title={`Personaje de ${face?.name ?? ''}`}>
        {face && (
          <AvatarPicker
            value={face.avatar}
            onChange={avatar => {
              void update('game_players', face.id, { avatar })
              setFace(null)
            }}
          />
        )}
      </Sheet>
    </>
  )
}
function Party() {
  const [open, setOpen] = useState(''),
    [line, setLine] = useState<Record<string, string>>({})
  const next = (k: string, l: readonly string[]) => {
    const o = l.filter(x => x !== line[k])
    setLine({ ...line, [k]: o[randomInt(o.length)] })
  }
  return (
    <div className="mt-5 grid grid-cols-1 items-start gap-3 px-5 lg:grid-cols-2 lg:px-0">
      {PARTY_GAMES.map(g => {
        const on = open === g.key
        return (
          <article key={g.key} className="tarjeta overflow-hidden">
            <button
              type="button"
              aria-expanded={on}
              onClick={() => setOpen(on ? '' : g.key)}
              className="flex w-full items-center gap-4 p-4 text-left"
            >
              <Icon3D e={g.icon} size={54} />
              <b className="flex-1 text-lg leading-tight">{g.title}</b>
              <Plus className={`text-granate transition-transform ${on ? 'rotate-45' : ''}`} />
            </button>
            {on && (
              <div className="border-t border-borde p-4">
                <ol className="space-y-2">
                  {g.rules.map((r, i) => (
                    <li key={r} className="flex gap-3 text-[15px]">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-arena text-[13px] font-bold">
                        {i + 1}
                      </span>
                      {r}
                    </li>
                  ))}
                </ol>
                {g.prompts.length > 0 && (
                  <div className="mt-4 rounded-[20px] bg-granate p-5 text-center text-white">
                    <p className="min-h-16 text-xl leading-snug font-bold" aria-live="polite">
                      {line[g.key] ?? 'Saca la primera carta'}
                    </p>
                    <Btn kind="white" className="mt-4" onClick={() => next(g.key, g.prompts)}>
                      <Shuffle size={18} />
                      {line[g.key] ? 'Otra carta' : 'Empezar'}
                    </Btn>
                  </div>
                )}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
