// Compra común: cantidades, cobertura con lo que otros llevan, concurrencia, votaciones.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { add, buy, edit, fails, id, item, ok, person, plan, root, row, denied } from './util.mjs'

let p, andres, sofia, nico
before(async () => {
  p = await plan()
  ;[andres, sofia, nico] = [await person(p, 'Andrés'), await person(p, 'Sofía'), await person(p, 'Nico')]
})
const cover = (who, want_id, supply_id, quantity = 1) =>
  who.c.from('entry_coverage').insert({ id: id(), event_id: p.E, want_id, supply_id, quantity })
const live = async supply =>
  ok(await root.from('entry_coverage').select('quantity').eq('supply_id', supply).is('deleted_at', null)).reduce(
    (s, c) => s + c.quantity,
    0,
  )

test('lo que lleva Sofía cubre lo de Andrés una sola vez y sigue siendo suyo', async () => {
  const want = await add(p, andres, { name: 'Vodka', unit: 'botella' })
  const supply = await add(p, sofia, { name: 'Vodka', unit: 'botellas', entry_type: 'bring', shareable: true })
  fails(await cover(nico, want, supply), /quien lo lleva o quien lo ha pedido/)
  ok(await cover(sofia, want, supply))
  fails(await cover(sofia, want, supply), /suficiente|duplicate/)
  const other = await add(p, nico, { name: 'Vodka', unit: 'botella' })
  fails(await cover(sofia, other, supply), /No queda suficiente/)
  assert.equal((await row('items', supply)).owner_id, sofia.m)
  assert.equal(await live(supply), 1)
  // Si deja de compartirlo, la petición vuelve a quedar pendiente
  ok(await edit(sofia, supply, { shareable: false }))
  assert.equal(await live(supply), 0)
})

test('lo personal no se ofrece ni se descuenta', async () => {
  const want = await add(p, andres, { name: 'Cargador' }),
    mine = await add(p, sofia, { name: 'Cargador', entry_type: 'bring' })
  assert.equal((await row('items', mine)).shareable, false, 'por defecto no se comparte')
  fails(await cover(sofia, want, mine), /no se puede compartir/)
  fails(await cover(andres, want, mine), /no se puede compartir/)
})

test('no se mezclan unidades ni se cubre más de lo pedido', async () => {
  const want = await add(p, andres, { name: 'Agua', quantity: 2, unit: 'l' })
  const bottles = await add(p, sofia, {
    name: 'Agua',
    quantity: 6,
    unit: 'botella',
    entry_type: 'bring',
    shareable: true,
  })
  fails(await cover(sofia, want, bottles), /unidades no coinciden/)
  const liters = await add(p, sofia, {
    name: 'Agua',
    quantity: 5,
    unit: 'litros',
    entry_type: 'bring',
    shareable: true,
  })
  fails(await cover(sofia, want, liters, 3), /más de lo que hace falta/)
  ok(await cover(andres, want, liters, 2))
})

test('dos personas reservando a la vez el último cargador: solo una', async () => {
  const supply = await add(p, nico, { name: 'Regleta', entry_type: 'bring', shareable: true })
  const a = await add(p, andres, { name: 'Regleta' }),
    b = await add(p, sofia, { name: 'Regleta' })
  const r = await Promise.all([cover(andres, a, supply), cover(sofia, b, supply)])
  assert.equal(r.filter(x => !x.error).length, 1)
  assert.equal(await live(supply), 1)
})

test('comprar a medias no es comprar, y lo cubierto cuenta', async () => {
  const want = await add(p, andres, { name: 'Cerveza', brand: 'Amstel', quantity: 12, unit: 'lata' })
  const supply = await add(p, sofia, {
    name: 'Cerveza',
    brand: 'Amstel',
    quantity: 2,
    unit: 'lata',
    entry_type: 'bring',
    shareable: true,
  })
  ok(await cover(sofia, want, supply, 2))
  ok(await edit(nico, want, { assigned_to: nico.m }))
  ok(await buy(nico, p, want, 4, { unit: 'lata' }))
  let v = await row('items', want)
  assert.deepEqual([v.status, v.completed, v.bought_quantity], ['parcial', false, 4])
  ok(await buy(nico, p, want, 6, { unit: 'lata' }))
  v = await row('items', want)
  assert.deepEqual([v.status, v.completed, v.bought_quantity], ['comprado', true, 10])
})

test('reintentar una subida no duplica, y cada cambio sube la versión', async () => {
  const v = item(p, andres, { name: 'Uvas', quantity: 24 })
  for (let i = 0; i < 2; i++) ok(await andres.c.from('items').upsert(v, { onConflict: 'id', ignoreDuplicates: true }))
  assert.equal(ok(await root.from('items').select('id').eq('event_id', p.E).eq('name', 'Uvas')).length, 1)
  const [before_] = ok(await edit(andres, v.id, { quantity: 36 })),
    [after_] = ok(await edit(andres, v.id, { quantity: 48 }))
  assert.equal(after_.version, before_.version + 1)
})

test('una respuesta por persona en cada votación', async () => {
  const poll = id(),
    vote = (who, choice, member = who.m, key = id()) =>
      who.c.from('poll_votes').insert({ id: key, event_id: p.E, poll_id: poll, member_id: member, choice })
  ok(
    await andres.c.from('polls').insert({
      id: poll,
      event_id: p.E,
      question: '¿Qué bebida queréis?',
      options: ['Cava', 'Sidra'],
      created_by: andres.m,
    }),
  )
  ok(await vote(sofia, 0))
  assert.ok((await vote(sofia, 1)).error, 'voto doble')
  assert.ok((await vote(nico, 0, andres.m)).error, 'votar por otra persona')
  fails(await vote(nico, 5), /cerrada/)
  denied(await sofia.c.from('polls').update({ question: 'hack' }).eq('id', poll).select())
  ok(await andres.c.from('polls').update({ closed: true }).eq('id', poll))
  fails(await vote(nico, 0), /cerrada/)
})
