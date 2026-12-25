'use client'
import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChefHat, Clock, Pencil, ShoppingBasket, Trash2, Users } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import {
  ActionBar,
  Btn,
  Empty,
  Header,
  Icon3D,
  Note,
  Photo,
  RoundBtn,
  Segmented,
  Stats,
  Stepper,
} from '@/components/ui'
import { useAddMany } from '@/components/items'
import { Fav } from '@/components/fav'
import { RecipeSheet } from '@/components/recipe-form'
import { RECIPES, fromOwn } from '@/content/recipes'
import { covers, fmtQty, isBought, scaleQty } from '@/lib/menu'
import { remove, restore } from '@/lib/db'
export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  )
}
function View() {
  const k = useSearchParams().get('k'),
    router = useRouter(),
    { people, members, toast } = usePlan(),
    own = useRows('recipes'),
    mine = own.find(o => o.id === k),
    r = RECIPES.find(x => x.key === k) ?? (mine && fromOwn(mine)),
    bought = useRows('items')
      .filter(isBought)
      .map(i => i.name),
    addMany = useAddMany()
  const [n, setN] = useState(people),
    [tab, setTab] = useState<'ingredientes' | 'pasos' | 'alergenos'>('ingredientes'),
    [form, setForm] = useState(false)
  useEffect(() => setN(people), [people])
  if (!r)
    return (
      <>
        <Header back="/ideas/" title="Receta" />
        <div className="mt-6">
          <Empty e="🍽️" title="Esta receta ya no está" />
        </div>
      </>
    )
  const list = r.ingredients.map(i => ({
      i,
      q: scaleQty(i.qty, r.servings, n, i.unit),
      have: bought.some(b => covers(b, i)),
    })),
    missing = list.filter(x => !x.have),
    allergic = members.filter(m => m.allergies)
  const add = async () => {
    const x = await addMany(
      'comida',
      missing.map(({ i, q }) => ({
        name: i.name,
        icon: i.icon,
        quantity: q,
        unit: i.unit,
        category: i.category ?? 'comida',
      })),
    )
    toast(x.added ? `${x.added} ingredientes añadidos a «${x.list.name}»` : 'Ya estaban todos en la lista')
  }
  return (
    <>
      <Header
        back
        title={r.title}
        sub={r.description}
        actions={
          <>
            {mine && (
              <>
                <RoundBtn label="Editar receta" onClick={() => setForm(true)}>
                  <Pencil size={18} />
                </RoundBtn>
                <RoundBtn
                  label="Eliminar receta"
                  onClick={() => {
                    void remove('recipes', mine.id)
                    toast('Receta eliminada', { undo: () => void restore('recipes', mine.id) })
                    router.push('/ideas/')
                  }}
                >
                  <Trash2 size={18} />
                </RoundBtn>
              </>
            )}
            <Fav kind="receta" id={r.key} name={r.title} />
          </>
        }
      />
      <div className="lg:grid lg:grid-cols-2 lg:gap-10">
        <div className="px-5 lg:px-0">
          {r.image ? (
            <Photo k={r.image} alt={r.title} className="mt-4 h-60 w-full rounded-[22px] lg:h-[430px]" />
          ) : (
            <div className="mt-4 grid h-44 place-items-center rounded-[22px] bg-arena">
              <Icon3D e="🍽️" size={96} />
            </div>
          )}
          <div className="mt-4">
            <Stats
              items={[
                { icon: <Clock size={20} />, text: `${r.time} min` },
                { icon: <ChefHat size={20} />, text: r.difficulty },
                { icon: <Users size={20} />, text: r.diet === 'vegetariano' ? 'Vegetariano' : 'Omnívoro' },
              ]}
            />
          </div>
        </div>
        <div className="px-5 lg:px-0">
          <div className="mt-5">
            <Segmented
              label="Contenido"
              value={tab}
              onChange={setTab}
              options={[
                ['ingredientes', 'Ingredientes'],
                ['pasos', 'Preparación'],
                ['alergenos', 'Alérgenos'],
              ]}
            />
          </div>
          {tab === 'ingredientes' && (
            <>
              <div className="mt-5 flex items-center justify-between">
                <span className="font-semibold">Comensales</span>
                <Stepper label="Comensales" value={n} onChange={setN} max={60} />
              </div>
              <ul className="tarjeta mt-4 divide-y divide-borde/70">
                {list.map(({ i, q, have }) => (
                  <li key={i.name} className="flex min-h-14 items-center gap-3 px-3.5 py-2">
                    <Icon3D e={i.icon} size={32} />
                    <span className="flex-1 font-medium">
                      {i.name}
                      {i.optional && <span className="text-[13px] text-gris"> (opcional)</span>}
                      {have && <span className="block text-[13px] font-semibold text-pino">Ya comprado</span>}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {fmtQty(q)} {i.unit}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === 'pasos' && (
            <>
              {r.needs && <p className="mt-4 text-sm text-gris">Necesitas: {r.needs.toLowerCase()}.</p>}
              <ol className="mt-4 space-y-4">
                {r.steps.map((s, i) => (
                  <li key={i} className="flex gap-3.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-granate text-sm font-bold text-white">
                      {i + 1}
                    </span>
                    <p className="pt-1 leading-relaxed">{s}</p>
                  </li>
                ))}
              </ol>
              {r.tip && (
                <div className="mt-5">
                  <Note>
                    <b>Consejo:</b> {r.tip}
                  </Note>
                </div>
              )}
            </>
          )}
          {tab === 'alergenos' && (
            <div className="mt-5 space-y-3">
              <div className="flex flex-wrap gap-2">
                {r.allergens.length ? (
                  r.allergens.map(a => (
                    <span key={a} className="rounded-full bg-[#fbe4e7] px-4 py-2 text-sm font-semibold text-vino">
                      {a}
                    </span>
                  ))
                ) : (
                  <p>No hay alérgenos anotados.</p>
                )}
              </div>
              <Note>
                Son orientativos. Comprueba siempre la etiqueta de cada producto y evita la contaminación cruzada si hay
                alergias.
              </Note>
              {allergic.length > 0 && (
                <div className="tarjeta p-4">
                  <b>En vuestro grupo</b>
                  <ul className="mt-1 text-[15px]">
                    {allergic.map(m => (
                      <li key={m.id}>
                        {m.display_name}: {m.allergies}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <ActionBar label="Te faltan" value={`${missing.length} de ${list.length}`}>
        <Btn disabled={!missing.length} onClick={() => void add()}>
          <ShoppingBasket size={19} />
          <span className="leading-tight">Añadir ingredientes a mi lista</span>
        </Btn>
      </ActionBar>
      {mine && <RecipeSheet open={form} onClose={() => setForm(false)} recipe={mine} />}
    </>
  )
}
