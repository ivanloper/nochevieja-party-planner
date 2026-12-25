import type { Course, Diet, Ingredient, Item } from './types'
import type { Recipe } from '@/content/recipes'
import { guess, norm } from './icons'
const NOT: Record<string, RegExp> = {
  queso: /crema|brie|camembert/,
  patatas: /fritas|chips|bolsa/,
  pan: /rallado|molde/,
  chocolate: /blanco/,
  tomate: /frito/,
  pasta: /dientes/,
  quesos: /crema/,
}
const st = (s: string) =>
  norm(s)
    .split(' ')
    .map(w =>
      w
        .replace(/ces$/, 'z')
        .replace(/([aeiou])s$/, '$1')
        .replace(/([lnrdz])es$/, '$1'),
    )
/** ¿Lo comprado sirve como este ingrediente? */
export function covers(product: string, ing: Ingredient): boolean {
  const p = st(product),
    text = norm(product)
  if (ing.category !== 'bebidas' && guess(product).category === 'bebidas') return false
  return [ing.name, ...(ing.match ?? [])].some(k => {
    const words = st(k).filter(w => w.length > 2 && w !== 'para')
    return words.length > 0 && words.every(w => p.includes(w)) && !NOT[norm(k)]?.test(text)
  })
}
export type Suggestion = { recipe: Recipe; have: Ingredient[]; missing: Ingredient[]; score: number }
export function rank(recipes: Recipe[], bought: string[], diet: Diet, course: Course): Suggestion[] {
  return recipes
    .filter(r => r.course === course && (diet === 'omnivoro' || r.diet === 'vegetariano'))
    .map(recipe => {
      const need = recipe.ingredients.filter(i => !i.optional)
      const have = need.filter(i => bought.some(b => covers(b, i)))
      return {
        recipe,
        have,
        missing: need.filter(i => !have.includes(i)),
        score: need.length ? have.length / need.length : 0,
      }
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (diet === 'omnivoro' ? Number(b.recipe.diet === 'omnivoro') - Number(a.recipe.diet === 'omnivoro') : 0) ||
        a.recipe.time - b.recipe.time,
    )
}
export const scaleQty = (q: number, from: number, to: number, unit: string) => {
  const v = (q * to) / from
  if (['ud', 'barra', 'manojo', 'bolsa', 'dientes', ''].includes(unit)) return Math.max(0.5, Math.ceil(v * 2) / 2)
  if (unit === 'g' || unit === 'ml') return Math.max(5, Math.round(v / 5) * 5)
  return Math.round(v * 10) / 10
}
export const fmtQty = (n: number) =>
  n === 0.5 ? '½' : Number.isInteger(n) ? String(n) : n.toLocaleString('es-ES', { maximumFractionDigits: 2 })
export const grapes = (people: number, reserve: number) => 12 * people + reserve
export const isBought = (i: Item) =>
  i.completed &&
  (i.entry_type ?? 'common') !== 'bring' &&
  i.entry_type !== 'task' &&
  ['comida', 'bebidas', 'decoracion', 'fiesta', 'apartamento', 'neceser', 'ropa', 'musica', 'otros', 'viaje'].includes(
    i.category,
  )
export const euro = (n: number) => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })
