'use client'
import { useState } from 'react'
import Link from 'next/link'
import { BookmarkCheck, RefreshCw, ShoppingBasket, Trash2 } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { ActionBar, Btn, Garland, Header, Icon3D, Note, Photo, Progress, Segmented } from '@/components/ui'
import { useAddMany } from '@/components/items'
import { COURSE_LABEL, RECIPES, fromOwn } from '@/content/recipes'
import { fmtQty, isBought, rank, scaleQty } from '@/lib/menu'
import { insert, remove } from '@/lib/db'
import type { Course, Diet } from '@/lib/types'
const COURSES: Course[] = ['entrante', 'principal', 'postre']
export default function MenuPage() {
  const { me, eventId, people, members, toast } = usePlan(),
    items = useRows('items'),
    own = useRows('recipes').map(fromOwn),
    saved = useRows('menu_dishes'),
    addMany = useAddMany()
  const [diet, setDiet] = useState<Diet>(me.diet),
    [skip, setSkip] = useState<Record<string, number>>({})
  const all = [...RECIPES, ...own],
    bought = items.filter(i => isBought(i) && ['comida', 'bebidas'].includes(i.category)).map(i => i.name),
    veg = members.filter(m => m.diet === 'vegetariano').length
  const picks = COURSES.map(c => {
    const l = rank(all, bought, diet, c)
    return { c, l, s: l[(skip[diet + c] ?? 0) % Math.max(1, l.length)] }
  }).filter(x => x.s)
  const missing = picks
    .flatMap(p =>
      p.s.missing.map(i => ({
        name: i.name,
        icon: i.icon,
        unit: i.unit,
        category: i.category ?? 'comida',
        quantity: scaleQty(i.qty, p.s.recipe.servings, people, i.unit),
      })),
    )
    .filter((x, n, a) => a.findIndex(y => y.name === x.name) === n)
  const save = async () => {
    for (const p of picks) {
      for (const d of saved.filter(d => d.course === p.c && d.diet === diet)) await remove('menu_dishes', d.id)
      await insert('menu_dishes', {
        id: crypto.randomUUID(),
        event_id: eventId,
        recipe_key: p.s.recipe.key,
        course: p.c,
        diet,
        servings: people,
        created_by: me.id,
      })
    }
    toast(`Menú ${diet === 'omnivoro' ? 'omnívoro' : 'vegetariano'} guardado para el grupo`)
  }
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        back
        title="Menú con lo comprado"
        sub={
          bought.length
            ? `Combino los ${bought.length} productos de comida y bebida que ya tenéis.`
            : 'Cuando marquéis productos como comprados, elegiré los platos que mejor los aprovechen.'
        }
      />
      <div className="mt-5 px-5 lg:max-w-md lg:px-0">
        <Segmented<Diet>
          label="Tipo de menú"
          value={diet}
          onChange={setDiet}
          options={[
            ['omnivoro', '🍖 Omnívoro'],
            ['vegetariano', '🌱 Vegetariano'],
          ]}
        />
      </div>
      {veg > 0 && diet === 'omnivoro' && (
        <div className="mx-5 mt-4 lg:mx-0">
          <Note>
            {veg === 1 ? 'Hay una persona vegetariana' : `Hay ${veg} personas vegetarianas`} en el grupo. Prepara
            también el menú vegetariano.
          </Note>
        </div>
      )}
      <div className="mt-5 grid grid-cols-1 gap-4 px-5 lg:grid-cols-3 lg:px-0">
        {picks.map(({ c, l, s }) => (
          <article key={c} className="tarjeta overflow-hidden p-2">
            <Link href={`/ideas/receta/?k=${s.recipe.key}`} className="block">
              <div className="relative">
                {s.recipe.image ? (
                  <Photo k={s.recipe.image} alt={s.recipe.title} className="h-44 w-full rounded-[16px]" />
                ) : (
                  <div className="grid h-44 place-items-center rounded-[16px] bg-arena">
                    <Icon3D e="🍽️" size={80} />
                  </div>
                )}
                <span className="absolute top-3 left-3 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-bold shadow-suave">
                  {COURSE_LABEL[c]}
                </span>
              </div>
              <h2 className="px-2 pt-3 text-lg leading-tight font-bold">{s.recipe.title}</h2>
            </Link>
            <div className="px-2 pb-2">
              <p className="mt-1 mb-2 text-sm text-gris">
                Tenéis {s.have.length} de {s.have.length + s.missing.length} ingredientes · {s.recipe.time} min
              </p>
              <Progress v={s.score} label={`Ingredientes disponibles para ${s.recipe.title}`} />
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {s.have.map(i => (
                  <li
                    key={i.name}
                    className="flex items-center gap-1 rounded-full bg-[#e9f0dc] py-1 pr-3 pl-1.5 text-[13px] font-medium text-pino"
                  >
                    <Icon3D e={i.icon} size={20} />
                    {i.name}
                  </li>
                ))}
                {s.missing.map(i => (
                  <li
                    key={i.name}
                    className="flex items-center gap-1 rounded-full bg-arena py-1 pr-3 pl-1.5 text-[13px]"
                  >
                    <Icon3D e={i.icon} size={20} />
                    Falta: {i.name.toLowerCase()}, {fmtQty(scaleQty(i.qty, s.recipe.servings, people, i.unit))} {i.unit}
                  </li>
                ))}
              </ul>
              {l.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSkip({ ...skip, [diet + c]: (skip[diet + c] ?? 0) + 1 })}
                  className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-granate"
                >
                  <RefreshCw size={16} />
                  Otra opción
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <div className="mt-4 px-5 lg:px-0">
        <Note>
          Las cantidades están calculadas para {people}. Si alguien tiene alergia, revisa los alérgenos de cada receta y
          las etiquetas.
        </Note>
      </div>
      {saved.length > 0 && (
        <section className="mt-7 px-5 lg:px-0">
          <h2 className="mb-3 text-[19px] font-bold">Menú decidido</h2>
          <ul className="tarjeta divide-y divide-borde/70">
            {[...saved]
              .sort((a, b) => a.diet.localeCompare(b.diet) || COURSES.indexOf(a.course) - COURSES.indexOf(b.course))
              .map(d => {
                const r = all.find(x => x.key === d.recipe_key)
                return (
                  r && (
                    <li key={d.id} className="flex items-center gap-3 p-2.5">
                      <Link href={`/ideas/receta/?k=${r.key}`} className="flex min-w-0 flex-1 items-center gap-3">
                        {r.image ? <Photo k={r.image} className="size-14 rounded-2xl" /> : <Icon3D e="🍽️" size={44} />}
                        <span className="min-w-0">
                          <b className="block truncate">{r.title}</b>
                          <span className="text-[13px] text-gris">
                            {COURSE_LABEL[d.course]} · {d.diet === 'omnivoro' ? 'Omnívoro' : 'Vegetariano'}
                          </span>
                        </span>
                      </Link>
                      <button
                        type="button"
                        aria-label={`Quitar ${r.title} del menú`}
                        onClick={() => void remove('menu_dishes', d.id)}
                        className="grid size-11 place-items-center text-gris"
                      >
                        <Trash2 size={18} />
                      </button>
                    </li>
                  )
                )
              })}
          </ul>
        </section>
      )}
      <ActionBar>
        <Btn kind="soft" onClick={() => void save()}>
          <BookmarkCheck size={18} />
          Guardar
        </Btn>
        <Btn
          full
          disabled={!missing.length}
          onClick={async () => {
            const x = await addMany('comida', missing)
            toast(x.added ? `${x.added} ingredientes a «${x.list.name}»` : 'Ya estaban en la lista')
          }}
        >
          <ShoppingBasket size={18} />
          {missing.length ? 'Añadir lo que falta' : 'Lo tenéis todo'}
        </Btn>
      </ActionBar>
    </>
  )
}
