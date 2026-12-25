'use client'
import { useEffect, useState } from 'react'
import { insert, update } from '@/lib/db'
import { guess } from '@/lib/icons'
import type { Course, Diet, Ingredient, OwnRecipe } from '@/lib/types'
import { usePlan } from './app'
import { Btn, Field, Segmented, Sheet, Stepper } from './ui'
const UNITS = 'g|kg|ml|l|ud|cucharadas?|cucharaditas?|pizcas?|dientes?|latas?|bolsas?|barras?|manojos?|paquetes?'
/** «200 g de queso» → cantidad, unidad y nombre. */
export function parseIngredient(line: string): Ingredient | null {
  const m = line
    .trim()
    .replace(/^[-•*]\s*/, '')
    .match(new RegExp(`^(\\d+(?:[.,]\\d+)?)?\\s*(?:(${UNITS})\\b\\.?)?\\s*(?:de\\s+)?(.+)$`, 'i'))
  if (!m?.[3]) return null
  const g = guess(m[3], 'comida'),
    name = m[3].trim()
  return {
    name: name[0].toUpperCase() + name.slice(1),
    qty: m[1] ? Number(m[1].replace(',', '.')) : 1,
    unit: m[2]?.toLowerCase() ?? (m[1] ? 'ud' : ''),
    icon: g.icon,
    category: g.category,
  }
}
const line = (i: Ingredient) => `${String(i.qty).replace('.', ',')} ${i.unit ? i.unit + ' de ' : ''}${i.name}`
export function RecipeSheet({ open, onClose, recipe }: { open: boolean; onClose: () => void; recipe?: OwnRecipe }) {
  const { eventId, me, toast } = usePlan(),
    blank = {
      title: '',
      description: '',
      course: 'principal' as Course,
      diet: 'omnivoro' as Diet,
      time: 30,
      servings: 4,
      ing: '',
      steps: '',
      allergens: '',
    },
    [f, setF] = useState(blank)
  useEffect(() => {
    if (open)
      setF(
        recipe
          ? {
              title: recipe.title,
              description: recipe.description,
              course: recipe.course,
              diet: recipe.diet,
              time: recipe.preparation_time,
              servings: recipe.servings,
              ing: recipe.ingredients.map(line).join('\n'),
              steps: recipe.instructions.join('\n'),
              allergens: recipe.allergens.join(', '),
            }
          : blank,
      )
  }, [open, recipe]) // eslint-disable-line
  const ing = f.ing
      .split('\n')
      .filter(x => x.trim())
      .map(parseIngredient)
      .filter(x => !!x),
    steps = f.steps
      .split('\n')
      .map(s => s.trim().replace(/^\d+[.)]\s*/, ''))
      .filter(Boolean),
    ok = f.title.trim() && ing.length > 0
  const save = async () => {
    const v = {
      title: f.title.trim(),
      description: f.description.trim(),
      course: f.course,
      diet: f.diet,
      preparation_time: Math.max(1, f.time || 30),
      servings: f.servings,
      ingredients: ing,
      instructions: steps,
      allergens: f.allergens
        .split(',')
        .map(s => s.trim())
        .filter(Boolean),
    }
    if (recipe) await update('recipes', recipe.id, v)
    else
      await insert('recipes', {
        id: crypto.randomUUID(),
        event_id: eventId,
        created_by: me.id,
        difficulty: 'Fácil',
        image: null,
        ...v,
      })
    toast('Receta guardada')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={recipe ? 'Editar receta' : 'Mi receta'}
      footer={
        <Btn full disabled={!ok} onClick={() => void save()}>
          Guardar receta
        </Btn>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre">
          <input
            className="campo"
            maxLength={100}
            value={f.title}
            onChange={e => setF({ ...f, title: e.target.value })}
          />
        </Field>
        <Field label="Descripción (opcional)">
          <input
            className="campo"
            maxLength={500}
            value={f.description}
            onChange={e => setF({ ...f, description: e.target.value })}
          />
        </Field>
        <Segmented<Course>
          label="Plato"
          value={f.course}
          onChange={course => setF({ ...f, course })}
          options={[
            ['entrante', 'Entrante'],
            ['principal', 'Principal'],
            ['postre', 'Postre'],
          ]}
        />
        <Segmented<Diet>
          label="Tipo"
          value={f.diet}
          onChange={diet => setF({ ...f, diet })}
          options={[
            ['omnivoro', 'Omnívoro'],
            ['vegetariano', 'Vegetariano'],
          ]}
        />
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="mb-1.5 block text-sm font-semibold">Comensales</span>
            <Stepper label="Comensales" value={f.servings} onChange={servings => setF({ ...f, servings })} max={60} />
          </div>
          <div className="w-32">
            <Field label="Minutos">
              <input
                className="campo"
                inputMode="numeric"
                value={f.time || ''}
                onChange={e => setF({ ...f, time: Math.min(600, Number(e.target.value.replace(/\D/g, ''))) })}
              />
            </Field>
          </div>
        </div>
        <Field label="Ingredientes, uno por línea">
          <textarea
            className="campo"
            rows={5}
            placeholder={'500 g de gambas\n4 dientes de ajo'}
            value={f.ing}
            onChange={e => setF({ ...f, ing: e.target.value })}
          />
        </Field>
        <Field label="Pasos, uno por línea">
          <textarea className="campo" rows={5} value={f.steps} onChange={e => setF({ ...f, steps: e.target.value })} />
        </Field>
        <Field label="Alérgenos, separados por comas">
          <input className="campo" value={f.allergens} onChange={e => setF({ ...f, allergens: e.target.value })} />
        </Field>
      </div>
    </Sheet>
  )
}
