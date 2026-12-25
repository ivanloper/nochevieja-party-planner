import { describe, expect, it } from 'vitest'
import {
  availableOf,
  brandOk,
  can,
  consolidate,
  coverageOffers,
  demandsOf,
  derive,
  expenses,
  exportText,
  facts,
  historyOf,
  needsOf,
  patchState,
  pendingOf,
  shareOf,
  similarGroups,
  suggestName,
  summary,
  unitKey,
} from '@/lib/entries'
import { textPdf } from '@/lib/pdf'
import { buildSeed } from '@/content/seed'
import type { Coverage, Item, Purchase, PurchaseMember, Response } from '@/lib/types'

let n = 0
const item = (o: Partial<Item>): Item => ({
  id: 'i' + ++n,
  event_id: 'e',
  list_id: 'l',
  name: 'Cerveza',
  category: 'bebidas',
  icon: '🍺',
  quantity: 1,
  unit: '',
  notes: '',
  description: '',
  assigned_to: null,
  completed: false,
  completed_by: null,
  completed_at: null,
  priority: 'normal',
  price: null,
  receipt_id: null,
  sort_order: 0,
  created_by: 'andres',
  entry_type: 'product',
  owner_id: 'andres',
  brand: '',
  brand_alternatives: '',
  shareable: false,
  visibility: 'grupo',
  status: 'pendiente',
  bought_quantity: 0,
  bought_brand: '',
  location: '',
  price_estimate: null,
  paid_by: null,
  version: 1,
  ...o,
})
const cov = (want: Item, supply: Item, quantity: number, o: Partial<Coverage> = {}): Coverage => ({
  id: 'c' + ++n,
  event_id: 'e',
  want_id: want.id,
  supply_id: supply.id,
  quantity,
  confirmed_by: null,
  ...o,
})
const reply = (i: Item, member_id: string, o: Partial<Response> = {}): Response => ({
  id: `${i.id}:${member_id}`,
  event_id: 'e',
  item_id: i.id,
  member_id,
  response: 'quiero',
  quantity: 1,
  unit: '',
  brand: '',
  alternatives: '',
  notes: '',
  ...o,
})
const bought = (i: Item, member_id: string, quantity: number, o: Partial<Purchase> = {}): Purchase => ({
  id: 'p' + ++n,
  event_id: 'e',
  item_id: i.id,
  member_id,
  quantity,
  unit: '',
  price: null,
  brand: '',
  notes: '',
  surplus: false,
  receipt_id: null,
  bought_at: `2026-12-30T10:00:${String(n % 60).padStart(2, '0')}Z`,
  delivered_at: null,
  ...o,
})

describe('lo que pide cada persona', () => {
  it('suma las respuestas «Lo quiero» y deja fuera los «Paso»', () => {
    const beer = item({ name: 'Heineken', quantity: 1 })
    const f = facts([beer], {
      responses: [
        reply(beer, 'sofia', { quantity: 12, unit: 'lata' }),
        reply(beer, 'nico', { quantity: 6, unit: 'latas' }),
        reply(beer, 'adrian', { response: 'paso' }),
      ],
    })
    expect(needsOf(beer, f)).toEqual([{ unit: 'lata', requested: 18, covered: 0, bought: 0, pending: 18 }])
    expect(demandsOf(beer, f.responses).map(d => d.member)).toEqual(['sofia', 'nico'])
  })
  it('sin respuestas vale la cantidad de quien lo añadió', () => {
    expect(needsOf(item({ quantity: 3, unit: 'botella' }), facts([]))).toMatchObject([
      { unit: 'botella', requested: 3, pending: 3 },
    ])
  })
})

describe('compra consolidada', () => {
  const heineken = item({ brand: '', name: 'Cerveza' }),
    sin = item({ name: 'Cerveza sin alcohol', brand: 'Heineken', quantity: 2, unit: 'lata' }),
    water = item({ quantity: 2, unit: 'l', owner_id: 'ana' })
  const hidden = [
    item({ quantity: 9, unit: 'lata', deleted_at: '2026-12-01' }),
    item({ quantity: 9, unit: 'lata', visibility: 'privado' }),
    item({ quantity: 9, unit: 'lata', entry_type: 'bring', status: 'llevare' }),
  ]
  const f = facts([heineken, sin, water, ...hidden], {
    responses: [
      reply(heineken, 'andres', { quantity: 6, unit: 'lata', brand: 'Heineken' }),
      reply(heineken, 'sofia', { quantity: 6, unit: 'latas', brand: 'heineken' }),
      reply(heineken, 'nico', { quantity: 4, unit: 'lata', brand: 'Amstel' }),
    ],
  })
  const g = consolidate(f)
  it('agrupa el mismo producto, separa marcas y no suma unidades distintas', () => {
    const cans = g.find(x => x.name === 'Cerveza' && x.unit === 'lata')!
    expect(cans.requested).toBe(16)
    expect(cans.variants.map(v => [v.brand, v.requested]).sort()).toEqual([
      ['Amstel', 4],
      ['Heineken', 12],
    ])
    expect(g.find(x => x.unit === 'l')!.requested).toBe(2)
    expect(g.find(x => x.name === 'Cerveza sin alcohol')!.requested).toBe(2)
    expect(g).toHaveLength(3)
  })
  it('descuenta lo cubierto y lo comprado', () => {
    const want = item({ name: 'Vodka', quantity: 3, unit: 'botella' }),
      bring = item({
        name: 'Vodka',
        entry_type: 'bring',
        shareable: true,
        unit: 'botella',
        owner_id: 'sofia',
        status: 'llevare',
      })
    const all = facts([want, bring], {
      coverage: [cov(want, bring, 1), cov(want, bring, 5, { deleted_at: 'x' })],
      purchases: [
        bought(want, 'sofia', 1, { unit: 'botella' }),
        bought(want, 'sofia', 7, { unit: 'botella', deleted_at: 'x' }),
      ],
    })
    const [v] = consolidate(all)
    expect([v.requested, v.covered, v.bought, v.pending]).toEqual([3, 1, 1, 1])
    expect(pendingOf(want, all)).toBe(1)
  })
  it('unifica unidades escritas de otra forma', () => {
    expect([
      unitKey(''),
      unitKey('Uds.'),
      unitKey('unidades'),
      unitKey('Botellas'),
      unitKey('kilos'),
      unitKey('litros'),
      unitKey('gr'),
    ]).toEqual(['ud', 'ud', 'ud', 'botella', 'kg', 'l', 'g'])
  })
  it('sugiere, sin fusionar, nombres que se parecen', () => {
    const two = consolidate(
      facts([item({ name: 'Coca Cola Zero' }), item({ name: 'Coca-Cola Zero', owner_id: 'sofia' })]),
    )
    expect(two).toHaveLength(2)
    expect(similarGroups(two)).toHaveLength(1)
    expect(suggestName('coca cola zero', [item({ name: 'Coca-Cola Zero' })])).toBe('Coca-Cola Zero')
    expect(suggestName('Coca-Cola Zero', [item({ name: 'Coca-Cola Zero' })])).toBeNull()
    expect(suggestName('Cerveza sin alcohol', [item({ name: 'Cerveza' })])).toBeNull()
  })
})

describe('el estado sale de las compras, como en la base de datos', () => {
  const beer = item({ quantity: 4, unit: 'botella' })
  const state = (o: Partial<Item>, purchases: Purchase[] = []) =>
    derive({ ...beer, ...o }, facts([beer], { purchases }))
  it('pendiente, alguien se encarga, en proceso, en parte, comprada y recibida', () => {
    expect(state({}).status).toBe('pendiente')
    expect(state({ assigned_to: 'sofia' }).status).toBe('asignado')
    expect(state({ assigned_to: 'sofia', status: 'en_compra' }).status).toBe('en_compra')
    expect(state({ assigned_to: 'sofia' }, [bought(beer, 'sofia', 2, { unit: 'botella' })])).toMatchObject({
      status: 'parcial',
      completed: false,
      bought_quantity: 2,
    })
    expect(state({}, [bought(beer, 'sofia', 4, { unit: 'botella', price: 6 })])).toMatchObject({
      status: 'comprado',
      completed: true,
      completed_by: 'sofia',
      price: 6,
    })
    expect(
      state({}, [bought(beer, 'sofia', 4, { unit: 'botella', delivered_at: '2026-12-31T10:00:00Z' })]).status,
    ).toBe('recibido')
    expect(
      state({ status: 'comprado', completed: true, bought_quantity: 4 }, [
        bought(beer, 'sofia', 4, { unit: 'botella', deleted_at: 'x' }),
      ]),
    ).toMatchObject({ status: 'pendiente', completed: false, completed_by: null, bought_quantity: 0 })
  })
  it('lo que se lleva y las tareas no cambian', () => {
    const b = item({ entry_type: 'bring', status: 'preparado' })
    expect(derive(b, facts([b]))).toBe(b)
  })
})

describe('cobertura con lo que otros llevan', () => {
  const want = item({ name: 'Vodka', unit: 'botella' }),
    other = item({ name: 'Vodka', unit: 'botella', owner_id: 'nico' })
  const bring = item({
    name: 'vodka',
    unit: 'botellas',
    entry_type: 'bring',
    shareable: true,
    owner_id: 'sofia',
    status: 'llevare',
  })
  it('ofrece cubrir sin usar dos veces la misma botella', () => {
    const o = coverageOffers(facts([want, other, bring]))
    expect(o.map(x => [x.want.id, x.supply.id, x.quantity])).toEqual([[want.id, bring.id, 1]])
    expect(coverageOffers(facts([want, other, bring], { coverage: [cov(want, bring, 1)] }))).toEqual([])
    expect(availableOf(bring, [cov(want, bring, 1)])).toBe(0)
  })
  it('lo personal, otra unidad u otra marca no se ofrecen', () => {
    expect(coverageOffers(facts([want, { ...bring, shareable: false }]))).toEqual([])
    expect(coverageOffers(facts([want, { ...bring, unit: 'l' }]))).toEqual([])
    expect(
      coverageOffers(
        facts([
          { ...want, brand: 'Absolut' },
          { ...bring, brand: 'Smirnoff' },
        ]),
      ),
    ).toEqual([])
    expect(brandOk('Absolut', 'Smirnoff, Eristoff', 'eristoff')).toBe(true)
  })
})

describe('permisos en pantalla', () => {
  const andres = { id: 'andres', admin: false },
    sofia = { id: 'sofia', admin: false },
    boss = { id: 'boss', admin: true }
  it('editar solo lo propio, salvo quien organiza', () => {
    const v = item({})
    expect([can.edit(v, andres), can.edit(v, sofia), can.edit(v, boss)]).toEqual([true, false, true])
  })
  it('lo que alguien lleva solo lo cambia esa persona; una compra libre la coge cualquiera', () => {
    const bring = item({ entry_type: 'bring', status: 'llevare' }),
      free = item({}),
      taken = item({ assigned_to: 'nico', status: 'asignado' })
    expect([can.state(bring, sofia), can.state(bring, andres)]).toEqual([false, true])
    expect([
      can.state(free, sofia),
      can.take(free, sofia),
      can.state(taken, sofia),
      can.take(taken, sofia),
      can.release(taken, sofia),
    ]).toEqual([true, true, false, false, false])
    expect(can.state(item({ entry_type: 'task' }), sofia)).toBe(false)
    expect(patchState(item({ entry_type: 'bring', status: 'preparado' }), 'llevado', andres)).toMatchObject({
      completed: true,
    })
  })
})

describe('resumen, historial y gastos', () => {
  it('cuenta lo que tiene pendiente cada persona', () => {
    const a = item({}),
      b = item({ name: 'Ron' }),
      ice = item({ owner_id: 'sofia', assigned_to: 'andres', status: 'asignado', name: 'Hielo' })
    const items = [
      a,
      b,
      ice,
      item({ entry_type: 'bring', status: 'llevare', shareable: true }),
      item({ entry_type: 'bring', status: 'preparado' }),
      item({ entry_type: 'task', completed: true, status: 'hecho' }),
    ]
    const f = facts(items, { responses: [reply(a, 'andres'), reply(b, 'andres'), reply(ice, 'sofia')] })
    expect(summary('andres', f)).toMatchObject({
      wants: 2,
      brings: 2,
      shareable: 1,
      toBuy: 1,
      pendingTasks: 0,
      unconfirmed: 1,
      pending: 4,
      total: 6,
      done: 2,
      ready: false,
    })
    expect(summary('nadie', f)).toMatchObject({ total: 0, ready: false })
  })
  it('guarda quién compró cada cosa y lo que le falta por comprar', () => {
    const ron = item({ name: 'Ron', quantity: 2, assigned_to: 'sofia' }),
      ice = item({ name: 'Hielo', assigned_to: 'sofia' }),
      gin = item({ name: 'Ginebra' })
    const f = facts([ron, ice, gin], {
      purchases: [
        bought(ron, 'sofia', 1),
        bought(gin, 'sofia', 1, { delivered_at: '2026-12-31T09:00:00Z' }),
        bought(gin, 'nico', 1),
      ],
    })
    const h = historyOf('sofia', f)
    expect(h.records.map(r => [r.item.name, r.state]).sort()).toEqual([
      ['Ginebra', 'Entregado'],
      ['Ron', 'Comprado parcialmente'],
    ])
    expect(h.pending.map(i => i.name)).toEqual(['Ron', 'Hielo'])
  })
  it('separa lo compartido de lo individual', () => {
    const own = item({ price_estimate: 5 }),
      shared = item({ entry_type: 'common', owner_id: null }),
      later = item({ entry_type: 'common', price_estimate: 10 })
    const f = facts([own, shared, later], {
      responses: [reply(own, 'andres')],
      purchases: [bought(own, 'sofia', 1, { price: 6 }), bought(shared, 'andres', 1, { price: 30 })],
    })
    expect(expenses(f, 3)).toMatchObject({
      spent: 36,
      estimated: 15,
      shared: 30,
      perHead: 10,
      paid: { sofia: 6, andres: 30 },
      own: { andres: 6 },
    })
  })
  it('reparte una compra común entre quienes participan', () => {
    const rum = item({ entry_type: 'common', quantity: 6, unit: 'botella' })
    const who = (member_id: string, o: Partial<PurchaseMember> = {}): PurchaseMember => ({
      id: `${rum.id}:${member_id}`,
      event_id: 'e',
      item_id: rum.id,
      member_id,
      status: 'confirmado',
      quantity: null,
      ...o,
    })
    const all = [who('andres', { quantity: 2 }), who('sofia'), who('nico'), who('adrian', { status: 'no_participa' })]
    expect([shareOf(rum, all, 'andres'), shareOf(rum, all, 'sofia'), shareOf(rum, all, 'adrian')]).toEqual([2, 2, 0])
  })
})

describe('exportar', () => {
  const groups = consolidate(facts([item({ name: 'Jamón', brand: 'Señorío', quantity: 500, unit: 'g' })]))
  it('escribe productos, cantidades, marcas y estado', () => {
    const t = exportText('Lista de compra', groups, () => 'Andrés')
    for (const s of ['Lista de compra', 'Jamón', '500 g', 'Señorío', 'Andrés', 'Pendiente']) expect(t).toContain(s)
  })
  it('genera un PDF válido con acentos y varias páginas', () => {
    const pdf = textPdf(
      'Lista',
      Array.from({ length: 130 }, (_, i) => `Jamón (señorío) ${i} – 3 €`),
    )
    const s = Buffer.from(pdf).toString('latin1')
    expect(s.startsWith('%PDF-1.4')).toBe(true)
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(s).toContain('(Jam\xf3n \\(se\xf1or\xedo\\) 129 - 3 \x80)')
    expect(s.match(/\/Type \/Page\b/g)!.length).toBe(3)
    const xref = Number(s.match(/startxref\n(\d+)/)![1])
    expect(s.slice(xref, xref + 4)).toBe('xref')
  })
})

describe('lista inicial y orden de la compra', () => {
  const seed = buildSeed('e')
  it('la ropa, el neceser y los recordatorios no se cuelan como compras del grupo', () => {
    const names = consolidate(facts(seed.items)).map(x => x.name)
    for (const no of [
      'Abrigo de invierno',
      'Zapatos de fiesta',
      'Cepillo de dientes',
      'DNI',
      'Comprobar que la tele tiene canales',
    ])
      expect(names).not.toContain(no)
    for (const yes of ['Gambas peladas', 'Hielo', 'Cotillón', 'Bolsas de basura']) expect(names).toContain(yes)
    expect(seed.items.find(i => i.name === 'Abrigo de invierno')!.entry_type).toBe('task')
    expect(seed.items.find(i => i.name === 'Hielo')!.entry_type).toBe('product')
  })
  it('lo que pide la gente sale antes que las sugerencias para todos', () => {
    const vodka = item({ name: 'Vodka' })
    const g = consolidate(
      facts([item({ name: 'Aceite', owner_id: null }), vodka], { responses: [reply(vodka, 'andres')] }),
    )
    expect(g.map(x => x.name)).toEqual(['Vodka', 'Aceite'])
  })
})
