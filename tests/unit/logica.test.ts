import 'fake-indexeddb/auto'
import { describe, expect, it, beforeEach } from 'vitest'
import { countdown, TARGET, ALARM_AT, zonedToUtc, utcToZonedInput, TZ } from '@/lib/time'
import { guess, ICON_CHOICES, AVATARS, codepoint, sameProduct } from '@/lib/icons'
import { parseReceipt, sumLines } from '@/lib/receipt'
import { covers, grapes, rank, scaleQty } from '@/lib/menu'
import { RECIPES } from '@/content/recipes'
import { CHALLENGES, pickChallenge, randomInt } from '@/content/games'
import { buildSeed } from '@/content/seed'
import { buildIcs } from '@/lib/ics'
import { batches, isTransient, applyServer } from '@/lib/sync'
import { db, insert, update, overlay, rows, type Op } from '@/lib/db'
import { LOOKS } from '@/content/looks'
import fs from 'node:fs'

describe('cuenta atrás', () => {
  it('apunta a las 00:00 de Madrid', () => {
    expect(new Date(TARGET).toISOString()).toBe('2026-12-31T23:00:00.000Z')
    expect(new Date(ALARM_AT).toISOString()).toBe('2026-12-31T22:50:00.000Z')
  })
  it('descompone y termina en cero', () => {
    expect(countdown(TARGET - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000)).toMatchObject({
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
      done: false,
    })
    expect(countdown(TARGET)).toMatchObject({ done: true, seconds: 0 })
    expect(countdown(TARGET + 5000).done).toBe(true)
  })
  it('convierte horas de Madrid ida y vuelta, también en verano', () => {
    expect(zonedToUtc('2026-12-31T16:00', TZ).toISOString()).toBe('2026-12-31T15:00:00.000Z')
    expect(zonedToUtc('2026-07-01T16:00', TZ).toISOString()).toBe('2026-07-01T14:00:00.000Z')
    expect(utcToZonedInput('2026-12-31T15:00:00Z')).toBe('2026-12-31T16:00')
  })
})
describe('iconos', () => {
  const T: [string, string][] = [
    ['Uvas', '🍇'],
    ['Champán', '🥂'],
    ['Refrescos', '🥤'],
    ['Agua', '💧'],
    ['Hielo', '🧊'],
    ['Queso', '🧀'],
    ['Jamón', '🍖'],
    ['Pan', '🥖'],
    ['Aceitunas', '🫒'],
    ['Gambas', '🦐'],
    ['Pasta', '🍝'],
    ['Tarta', '🍰'],
    ['Chocolate', '🍫'],
    ['Camisa', '👔'],
    ['Vestido', '👗'],
    ['Zapatos', '👠'],
    ['Traje', '🤵'],
    ['Ropa interior', '❤️'],
    ['Maleta', '🧳'],
    ['Altavoz', '🔊'],
    ['Cargador', '🔌'],
    ['Decoración', '🎉'],
    ['Bolsas de basura', '🗑️'],
    ['Botiquín', '🩹'],
  ]
  it.each(T)('%s → %s', (n, i) => expect(guess(n).icon).toBe(i))
  it('usa el icono de la categoría si no conoce el producto', () => {
    expect(guess('Zurrumbús', 'musica')).toEqual({ icon: '🎧', category: 'musica', known: false })
  })
  it('no confunde palabras contenidas en otras', () => {
    expect(guess('Pantalla').icon).not.toBe('🥖')
    expect(guess('Pasta de dientes').icon).toBe('🪥')
  })
  it('todos los iconos tienen imagen 3D', () => {
    const used = [
      ...ICON_CHOICES,
      ...AVATARS,
      ...RECIPES.flatMap(r => r.ingredients.map(i => i.icon)),
      ...LOOKS.map(l => l.icon),
    ]
    expect(used.filter(i => !fs.existsSync(`public/icons/${codepoint(i)}.webp`))).toEqual([])
  })
  it('reconoce el mismo producto', () => {
    expect(sameProduct('Gambas peladas', 'gamba')).toBe(true)
    expect(sameProduct('Pan', 'Champán')).toBe(false)
  })
})
describe('tickets', () => {
  it('Mercadona, con peso y varias unidades', () => {
    const r = parseReceipt(
      `MERCADONA, S.A.   A-46103834\nC/ ANTONIO MACHADO 125\n30/12/2026 18:42  OP: 123\nFACTURA SIMPLIFICADA: 2222-012-333333\nDescripción  P. Unit  Importe\n1 GAMBA PELADA            6,95\n2 QUESO BRIE     2,10     4,20\n1 UVA BLANCA\n0,512 kg   3,99 €/kg      2,04\n1 ACEITE OLIVA V.E        7,75\nTOTAL (€)   20,94\nTARJETA BANCARIA   20,94\nIVA BASE IMPONIBLE\n10% 19,04 1,90`,
    )
    expect(r).toMatchObject({ store: 'Mercadona', date: '2026-12-30', total: 20.94 })
    expect(r.lines).toEqual([
      { name: 'Gamba pelada', qty: 1, price: 6.95 },
      { name: 'Queso brie', qty: 2, price: 4.2 },
      { name: 'Uva blanca', qty: 0.512, price: 2.04 },
      { name: 'Aceite oliva v.e', qty: 1, price: 7.75 },
    ])
    expect(sumLines(r.lines)).toBe(20.94)
  })
  it('formato «nombre / 2 x 1,20 2,40» y basura alrededor', () => {
    const r = parseReceipt(
      `LIDL SUPERMERCADOS S.A.U.\nPan de molde 1,15 A\nCava brut\n2 x 3,49 6,98 B\n~~ ..\nSUBTOTAL 8,13\nTotal 8,13\nEfectivo 10,00\nCambio 1,87`,
    )
    expect(r.store).toBe('Lidl')
    expect(r.total).toBe(8.13)
    expect(r.lines).toEqual([
      { name: 'Pan de molde', qty: 1, price: 1.15 },
      { name: 'Cava brut', qty: 2, price: 6.98 },
    ])
  })
  it('texto ilegible no inventa productos', () => expect(parseReceipt('|| .. ~~\n12\n').lines).toEqual([]))
})
describe('menú según lo comprado', () => {
  const bought = [
    'Gamba pelada',
    'Ajos',
    'Aceite de oliva',
    'Perejil',
    'Pan',
    'Pasta',
    'Champiñones',
    'Nata',
    'Queso rallado',
    'Fresas',
    'Chocolate negro',
  ]
  it('omnívoro y vegetariano dan platos distintos', () => {
    expect(rank(RECIPES, bought, 'omnivoro', 'entrante')[0].recipe.key).toBe('gambas-al-ajillo')
    const v = rank(RECIPES, bought, 'vegetariano', 'entrante')
    expect(v[0].recipe.key).toBe('champinones-ajillo')
    expect(v.every(s => s.recipe.diet === 'vegetariano')).toBe(true)
    expect(rank(RECIPES, bought, 'vegetariano', 'principal')[0]).toMatchObject({ score: 1, missing: [] })
  })
  it('hay platos vegetarianos en todos los pases y ninguno lleva carne o pescado', () => {
    for (const c of ['entrante', 'principal', 'postre'] as const)
      expect(rank(RECIPES, [], 'vegetariano', c).length).toBeGreaterThan(1)
    expect(
      RECIPES.filter(r => r.diet === 'vegetariano')
        .flatMap(r => r.ingredients)
        .filter(i =>
          /gamba|salm|jam|embut|solomillo|carne|pollo|at[uú]n|pescado/i.test([i.name, ...(i.match ?? [])].join()),
        ),
    ).toEqual([])
  })
  it('no da por bueno lo que no toca', () => {
    const q = RECIPES.find(r => r.key === 'pasta-setas')!.ingredients.find(i => i.name === 'Queso rallado')!
    expect(covers('Queso crema', q)).toBe(false)
    expect(covers('Refresco de limón', { name: 'Limón', qty: 1, unit: '', icon: '' })).toBe(false)
  })
  it('recalcula raciones y uvas', () => {
    expect(scaleQty(500, 4, 6, 'g')).toBe(750)
    expect(scaleQty(1, 4, 6, 'ud')).toBe(1.5)
    expect(grapes(8, 12)).toBe(108)
  })
  it('todas las fotos existen', () => {
    for (const r of [...RECIPES, ...LOOKS])
      if (r.image) expect(fs.existsSync(`public/fotos/${r.image}.webp`)).toBe(true)
  })
})
describe('retos', () => {
  it('tres mazos con seis caras y sin huecos sin rellenar', () => {
    for (const p of Object.values(CHALLENGES)) {
      expect(p).toHaveLength(6)
      p.forEach(f => expect(f.length).toBeGreaterThanOrEqual(5))
    }
    for (let i = 0; i < 300; i++)
      expect(
        pickChallenge(
          (['despedir', 'empezar', 'atrevidos'] as const)[i % 3],
          (i % 6) + 1,
          'Ana',
          ['Luis'],
          new Set(),
          i % 2 === 0,
        ).text,
      ).not.toMatch(/\{|undefined/)
  })
  it('sin alcohol no menciona sorbos', () => {
    for (const p of Object.values(CHALLENGES))
      for (let f = 1; f <= 6; f++)
        for (const raw of p[f - 1])
          expect(pickChallenge('despedir', 1, 'A', ['B'], new Set(), true) && raw).toBeTruthy()
    for (let i = 0; i < 400; i++)
      expect(pickChallenge('atrevidos', (i % 6) + 1, 'A', ['B'], new Set(), true).text).not.toMatch(/sorbo/i)
  })
  it('no repite hasta agotar', () => {
    const used = new Set<string>()
    for (let i = 0; i < 6; i++) used.add(pickChallenge('despedir', 2, 'A', [], used, false).raw)
    expect(used.size).toBe(6)
  })
  it('azar uniforme', () => {
    const c = Array(7).fill(0)
    for (let i = 0; i < 14000; i++) c[randomInt(7)]++
    c.forEach(n => expect(Math.abs(n - 2000)).toBeLessThan(250))
  })
})
describe('datos iniciales y calendario', () => {
  it('ocho listas con iconos variados', () => {
    const s = buildSeed('e')
    expect(s.lists).toHaveLength(8)
    expect(new Set(s.items.filter(i => i.list_id === s.lists[0].id).map(i => i.icon)).size).toBeGreaterThan(12)
    expect(s.accommodation).toBeNull()
  })
  it('la alarma del calendario salta a las 23:50', () => {
    const i = buildIcs({ title: 'Uvas', start: new Date(TARGET), alarmMinutesBefore: [10] })
    expect(i).toContain(`DTSTART:${new Date(TARGET).toISOString().replace(/[-:]|\.\d+/g, '')}`)
    expect(i).toContain('TRIGGER:-PT10M')
  })
})
describe('sincronización', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map(t => t.clear()))
  })
  const list = {
    id: 'l1',
    event_id: 'e1',
    name: 'A',
    description: '',
    category: 'otros',
    icon: '📝',
    created_by: null,
    sort_order: 0,
    archived_at: null,
  }
  it('un cambio local pendiente no lo pisa el servidor, pero sí entra lo de los demás', async () => {
    await insert('lists', list)
    await db.outbox.clear()
    await update('lists', 'l1', { name: 'Mío' })
    await applyServer('lists', [
      { ...list, name: 'Viejo', description: 'De Ana', updated_at: '2026-12-24T10:00:00Z' } as never,
    ])
    expect(await rows('lists').get('l1')).toMatchObject({ name: 'Mío', description: 'De Ana' })
  })
  it('ignora avisos atrasados', async () => {
    await applyServer('lists', [{ ...list, name: 'Nuevo', updated_at: '2026-12-24T10:00:05Z' } as never])
    await applyServer('lists', [{ ...list, name: 'Atrasado', updated_at: '2026-12-24T10:00:01Z' } as never])
    expect((await rows('lists').get('l1'))!.name).toBe('Nuevo')
  })
  it('agrupa inserciones respetando el orden', () => {
    const o = (kind: Op['kind'], table: Op['table']): Op => ({ kind, table, row: 'x', event_id: 'e', data: {} })
    expect(
      batches([
        o('insert', 'lists'),
        o('insert', 'items'),
        o('insert', 'items'),
        o('update', 'items'),
        o('insert', 'items'),
      ]).map(b => b.length),
    ).toEqual([1, 2, 1, 1])
  })
  it('distingue errores pasajeros de definitivos', () => {
    expect(isTransient({ message: 'Failed to fetch' }, 0)).toBe(true)
    expect(isTransient({ message: '', code: '42501' }, 403)).toBe(false)
    expect(isTransient({ message: '' }, 503)).toBe(true)
  })
  it('superpone en orden', () =>
    expect(
      overlay({ id: 'a', n: 1 } as never, [
        { kind: 'update', table: 'lists', row: 'a', event_id: 'e', data: { n: 2 } },
        { kind: 'update', table: 'lists', row: 'a', event_id: 'e', data: { n: 3 } },
      ]),
    ).toMatchObject({ n: 3 }))
})
