'use client'
import { Suspense, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Check, ChevronRight, Clock, ExternalLink, Pencil, Plus, Users } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { Btn, Garland, Header, Icon3D, Photo, RoundBtn, Segmented } from '@/components/ui'
import { LookPicture, LookSheet, Playlists, useMine, useOwn } from '@/components/own-ideas'
import { useAddMany } from '@/components/items'
import { Fav } from '@/components/fav'
import { RecipeSheet } from '@/components/recipe-form'
import { COURSE_LABEL, RECIPES, SHOPPING_IDEAS, fromOwn, type Recipe } from '@/content/recipes'
import { LOOKS, type Look } from '@/content/looks'
import { MOMENTS, STYLES, sp, yt } from '@/content/music'
import { norm } from '@/lib/icons'
import type { Diet, OwnLook } from '@/lib/types'
type Tab = 'comida' | 'looks' | 'musica'
export default function Page() {
  return (
    <Suspense>
      <Ideas />
    </Suspense>
  )
}
function Ideas() {
  const r = useRouter(),
    q = useSearchParams().get('t'),
    tab: Tab = q === 'looks' || q === 'musica' ? q : 'comida'
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        title={
          tab === 'looks' ? 'Looks para la noche' : tab === 'musica' ? 'La música de la noche' : 'Ideas para la cena'
        }
        sub={
          tab === 'musica'
            ? 'Dale al play. Esta noche es nuestra.'
            : tab === 'looks'
              ? 'Inspiración sin reglas: ponte lo que te haga sentir bien.'
              : 'Recetas para el apartamento, sin horno y sin complicaciones.'
        }
      />
      <div className="mt-5 px-5 lg:max-w-md lg:px-0">
        <Segmented<Tab>
          label="Sección"
          value={tab}
          onChange={t => r.replace('/ideas/?t=' + t, { scroll: false })}
          options={[
            ['comida', 'Comida'],
            ['looks', 'Looks'],
            ['musica', 'Música'],
          ]}
        />
      </div>
      {tab === 'comida' ? <Food /> : tab === 'looks' ? <Looks /> : <Music />}
    </>
  )
}
export const RecipeCard = ({ r }: { r: Recipe }) => (
  <Link href={`/ideas/receta/?k=${r.key}`} className="tarjeta pulsar block p-2">
    {r.image ? (
      <Photo k={r.image} alt={r.title} className="h-32 w-full rounded-[16px] lg:h-44" />
    ) : (
      <span className="grid h-32 place-items-center rounded-[16px] bg-arena lg:h-44">
        <Icon3D e="🍽️" size={64} />
      </span>
    )}
    <span className="block px-1.5 pt-2.5 pb-1.5">
      <b className="line-clamp-2 min-h-[2.5em] text-[15px] leading-tight">{r.title}</b>
      <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-gris">
        <span className="flex items-center gap-1">
          <Clock size={13} />
          {r.time} min
        </span>
        <span className="flex items-center gap-1">
          <Users size={13} />
          {r.servings}
        </span>
      </span>
      <span
        className={`mt-1 block text-[13px] font-semibold ${r.diet === 'vegetariano' ? 'text-pino' : 'text-granate'}`}
      >
        {r.diet === 'vegetariano' ? 'Vegetariano' : 'Omnívoro'}
      </span>
    </span>
  </Link>
)
function Food() {
  const { toast } = usePlan(),
    own = useRows('recipes').map(fromOwn),
    items = useRows('items'),
    addMany = useAddMany(),
    [diet, setDiet] = useState<'' | Diet>(''),
    [form, setForm] = useState(false)
  const all = [...own, ...RECIPES].filter(r => !diet || r.diet === diet),
    has = new Set(items.map(i => norm(i.name)))
  return (
    <>
      <Link
        href="/menu/"
        className="pulsar mx-5 mt-5 flex items-center gap-4 rounded-[22px] bg-granate p-4 text-white shadow-boton lg:mx-0"
      >
        <Icon3D e="🍽️" size={58} />
        <span className="flex-1">
          <b className="block text-lg leading-tight">Menú con lo comprado</b>
          <span className="text-sm text-white/90">Elige omnívoro o vegetariano y te propongo la cena.</span>
        </span>
        <ChevronRight />
      </Link>
      <div className="mt-5 flex flex-wrap gap-2 px-5 lg:px-0">
        {(
          [
            ['', 'Todas'],
            ['omnivoro', 'Omnívoras'],
            ['vegetariano', 'Vegetarianas'],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            type="button"
            aria-pressed={diet === k}
            onClick={() => setDiet(k)}
            className={`min-h-11 rounded-full px-4 text-sm font-semibold ${diet === k ? 'bg-granate text-white' : 'bg-arena'}`}
          >
            {t}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setForm(true)}
          className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-granate"
        >
          <Plus size={17} />
          Mi receta
        </button>
      </div>
      {(['entrante', 'principal', 'postre'] as const).map(c => {
        const l = all.filter(r => r.course === c)
        return (
          l.length > 0 && (
            <section key={c} className="mt-6 px-5 lg:px-0">
              <h2 className="mb-3 text-[19px] font-bold">{COURSE_LABEL[c]}</h2>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {l.map(r => (
                  <RecipeCard key={r.key} r={r} />
                ))}
              </div>
            </section>
          )
        )
      })}
      <section className="mt-8 px-5 lg:px-0">
        <h2 className="text-[19px] font-bold">Ideas para la compra</h2>
        <p className="mt-0.5 mb-3 text-[15px] text-gris">Un toque y va a vuestra lista.</p>
        {SHOPPING_IDEAS.map(g => (
          <div key={g.title} className="mb-5">
            <h3 className="mb-2 text-sm font-semibold text-gris">{g.title}</h3>
            <div className="flex flex-wrap gap-2">
              {g.items.map(([n, e]) => {
                const on = has.has(norm(n))
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={on}
                    onClick={async () => {
                      const x = await addMany(g.title === 'Bebidas' ? 'bebidas' : 'comida', [{ name: n, icon: e }])
                      toast(`${n} añadido a «${x.list.name}»`)
                    }}
                    className={`pulsar flex min-h-12 items-center gap-2 rounded-full pr-4 pl-2.5 text-[15px] font-medium ${on ? 'bg-arena !opacity-100' : 'bg-white shadow-suave'}`}
                  >
                    <Icon3D e={e} size={28} />
                    {n}
                    {on ? (
                      <Check size={16} className="text-pino" aria-label="Ya está en una lista" />
                    ) : (
                      <Plus size={16} className="text-granate" aria-hidden />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </section>
      <RecipeSheet open={form} onClose={() => setForm(false)} />
    </>
  )
}
type Card = { key: string; title: string; text: string; items: string[] }
function LookCard({ l, picture, by, onEdit }: { l: Card; picture: ReactNode; by?: string; onEdit?: () => void }) {
  const { toast } = usePlan(),
    addMany = useAddMany(),
    items = useRows('items'),
    on = l.items.every(x => items.some(i => norm(i.name) === norm(x)))
  return (
    <article className="tarjeta relative flex flex-col p-2">
      {picture}
      <span className="absolute top-4 right-4">
        <Fav kind="look" id={l.key} name={l.title} />
      </span>
      {onEdit && (
        <span className="absolute top-4 left-4">
          <RoundBtn label={'Editar ' + l.title} onClick={onEdit}>
            <Pencil size={17} />
          </RoundBtn>
        </span>
      )}
      <div className="flex flex-1 flex-col px-1.5 pt-2.5 pb-1.5">
        <h3 className="text-[15px] leading-tight font-bold break-words">{l.title}</h3>
        {by && <span className="text-[12px] font-semibold text-granate">De {by}</span>}
        <p className="mt-1 mb-3 text-[13px] leading-snug text-gris">{l.text}</p>
        {l.items.length > 0 && (
          <button
            type="button"
            disabled={on}
            onClick={async () => {
              const x = await addMany(
                'ropa',
                l.items.map(name => ({ name, category: 'ropa' })),
              )
              toast(`${l.title}: añadido a «${x.list.name}»`)
            }}
            className={`pulsar mt-auto min-h-11 rounded-full px-2 text-[13px] leading-tight font-semibold ${on ? 'bg-arena text-pino !opacity-100' : 'bg-granate text-white'}`}
          >
            {on ? 'Ya está en tu lista' : 'Añadir a mi lista de ropa'}
          </button>
        )}
      </div>
    </article>
  )
}
function Looks() {
  const [g, setG] = useState<Look['group']>('mujer'),
    own = useOwn('looks').filter(l => l.gender === g),
    mine = useMine(),
    { nameOf } = usePlan(),
    [form, setForm] = useState(false),
    [edit, setEdit] = useState<OwnLook>()
  return (
    <>
      <div className="mt-4 px-5 lg:max-w-md lg:px-0">
        <Segmented
          label="Tipo de look"
          value={g}
          onChange={setG}
          options={[
            ['mujer', 'Mujer'],
            ['hombre', 'Hombre'],
            ['rojo', 'Toque rojo'],
          ]}
        />
      </div>
      {g === 'rojo' && (
        <div className="mx-5 mt-5 flex items-center gap-4 rounded-[22px] bg-granate p-4 text-white lg:mx-0">
          <Icon3D e="🧣" size={54} />
          <div>
            <h2 className="text-lg leading-tight font-bold">Un toque rojo para empezar el año.</h2>
            <p className="mt-1 text-sm text-white/90">
              Una tradición divertida para la última noche. Opcional, visible o secreta.
            </p>
          </div>
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3 px-5 lg:grid-cols-4 lg:px-0">
        {own.map(l => (
          <LookCard
            key={l.id}
            l={{ key: l.id, title: l.title, text: l.text, items: l.items }}
            picture={<LookPicture look={l} />}
            by={l.created_by ? nameOf(l.created_by) : undefined}
            onEdit={
              mine(l)
                ? () => {
                    setEdit(l)
                    setForm(true)
                  }
                : undefined
            }
          />
        ))}
        {LOOKS.filter(l => l.group === g).map(l => (
          <LookCard
            key={l.key}
            l={l}
            picture={
              l.image ? (
                <Photo k={l.image} alt={l.title} className="h-48 w-full rounded-[16px] object-top lg:h-72" />
              ) : (
                <span className="grid h-48 place-items-center rounded-[16px] bg-[radial-gradient(circle_at_50%_35%,#fff,#eee3d2)] lg:h-72">
                  <Icon3D e={l.icon} size={96} />
                </span>
              )
            }
          />
        ))}
      </div>
      {g !== 'rojo' && (
        <>
          <div className="mt-4 px-5 lg:px-0">
            <Btn
              kind="soft"
              onClick={() => {
                setEdit(undefined)
                setForm(true)
              }}
            >
              <Plus size={18} />
              Añadir un look de {g}
            </Btn>
          </div>
          <LookSheet open={form} onClose={() => setForm(false)} gender={g} look={edit} />
        </>
      )}
    </>
  )
}
function Music() {
  const Links = ({ q, t }: { q: string; t: string }) => (
    <span className="flex shrink-0 gap-1.5">
      <a
        href={sp(q)}
        target="_blank"
        rel="noreferrer"
        aria-label={`${t} en Spotify`}
        className="pulsar grid min-h-11 place-items-center rounded-full bg-[#087c59] px-3.5 text-[13px] font-semibold text-white"
      >
        Spotify
      </a>
      <a
        href={yt(q)}
        target="_blank"
        rel="noreferrer"
        aria-label={`${t} en YouTube`}
        className="pulsar grid min-h-11 place-items-center rounded-full bg-arena px-3.5 text-[13px] font-semibold"
      >
        YouTube
      </a>
    </span>
  )
  return (
    <>
      <div className="relative mx-5 mt-5 overflow-hidden rounded-[22px] lg:mx-0">
        <Photo k="disco" alt="Bola de espejos" className="h-48 w-full lg:h-72" />
      </div>
      <Playlists />
      <section className="mt-7 px-5 lg:px-0">
        <h2 className="mb-3 text-[19px] font-bold">Para cada momento</h2>
        <ol className="tarjeta divide-y divide-borde/70">
          {MOMENTS.map(m => (
            <li key={m.title} className="flex flex-wrap items-center gap-3 p-3.5">
              <Icon3D e={m.icon} size={42} />
              <div className="min-w-[180px] flex-1">
                <b className="block leading-tight">{m.title}</b>
                <span className="text-[13px] text-gris">{m.text}</span>
              </div>
              <Links q={m.q} t={m.title} />
            </li>
          ))}
        </ol>
      </section>
      <section className="mt-7 px-5 lg:px-0">
        <h2 className="mb-3 text-[19px] font-bold">Por estilo</h2>
        <ul className="tarjeta divide-y divide-borde/70">
          {STYLES.map(([e, t, q]) => (
            <li key={t} className="flex flex-wrap items-center gap-3 p-3.5">
              <Icon3D e={e} size={34} />
              <b className="min-w-[120px] flex-1">{t}</b>
              <Links q={q} t={t} />
            </li>
          ))}
        </ul>
        <p className="mt-3 flex gap-2 text-[13px] text-gris">
          <ExternalLink size={15} className="mt-0.5 shrink-0" />
          Abre una búsqueda en Spotify o YouTube. La app no entra en tu cuenta ni reproduce nada por su cuenta.
        </p>
      </section>
    </>
  )
}
