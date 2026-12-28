// Demo pública (GitHub Pages): sin servidor, con una fiesta inventada que vive solo en el navegador de quien la visita.
import { db, getMeta, insert, rows } from './db'
import { createPlan } from './plan'
import { unitKey } from './entries'
import { newItem } from '@/components/items'
import { PARTY } from '@/party.config'

export const DEMO = process.env.NEXT_PUBLIC_DEMO === '1'

const PEOPLE = [
  ['Mazapán', '🤶'],
  ['Polvorón', '⛄'],
  ['Serpentina', '🦌'],
  ['Champán', '🥂'],
  ['Confeti', '🎉'],
  ['Peladilla', '🎄'],
]
// Quién (posición en PEOPLE), qué hace, nombre, cantidad y unidad
const WISHES: [number, 'product' | 'bring' | 'common', string, number, string][] = [
  [0, 'product', 'Uvas', 12, 'ud.'],
  [0, 'bring', 'Altavoz', 1, 'ud.'],
  [1, 'product', 'Uvas', 12, 'ud.'],
  [1, 'bring', 'Guirnalda de luces', 2, 'ud.'],
  [2, 'product', 'Mosto', 2, 'botella'],
  [2, 'bring', 'Turrones', 3, 'caja'],
  [3, 'common', 'Cava', 6, 'botella'],
  [4, 'bring', 'Juego de mesa', 1, 'ud.'],
  [5, 'product', 'Zumo de piña', 2, 'botella'],
]

let seeding: Promise<void> | undefined
export const seedDemo = () => (seeding ??= seed())

async function seed() {
  if (await getMeta('event')) return
  await createPlan(
    { display_name: 'Turrón', avatar: '🎅', diet: 'omnivoro', allergies: '' },
    { name: PARTY.name, guest_count: null, budget: 300 },
  )
  const event = (await getMeta<string>('event'))!,
    owner = (await getMeta<string>('member:' + event))!,
    ago = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString()
  await rows('members').update(owner, { username: 'turron', claimed_at: ago(72) })
  const people = PEOPLE.map(([name, avatar], i) => ({
    id: crypto.randomUUID(),
    event_id: event,
    role: 'member' as const,
    display_name: name,
    username: name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
    avatar,
    diet: 'omnivoro' as const,
    allergies: '',
    claimed_at: ago(48 - i * 7),
  }))
  await insert('members', people)
  const lists = await rows('lists').where('event_id').equals(event).sortBy('sort_order')
  await insert(
    'items',
    WISHES.map(([who, entry_type, name, quantity, unit], i) =>
      newItem({
        event_id: event,
        list_id: lists[entry_type === 'bring' ? 1 : 0].id,
        name,
        entry_type,
        quantity,
        unit,
        created_by: people[who].id,
        sort_order: Date.now() + i,
      }),
    ),
  )
  // Parte de la compra ya está hecha, para que se vea el progreso
  const bought = await rows('items')
    .where('event_id')
    .equals(event)
    .filter(i => i.list_id === lists[0].id && ['Pan', 'Turrones', 'Jamón', 'Mosto'].includes(i.name))
    .toArray()
  await insert(
    'purchases',
    bought.map((i, n) => ({
      id: crypto.randomUUID(),
      event_id: event,
      item_id: i.id,
      member_id: people[n % people.length].id,
      quantity: i.quantity,
      unit: unitKey(i.unit),
      price: 4 + n * 3,
      brand: '',
      notes: '',
      surplus: false,
      receipt_id: null,
      bought_at: ago(n + 1),
      delivered_at: null,
    })),
  )
  // No hay servidor al que enviarlo
  await db.outbox.clear()
}

/** Borra la fiesta inventada y la vuelve a crear. */
export async function resetDemo() {
  await db.delete()
  localStorage.clear()
  location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/`
}
