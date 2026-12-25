// Cada aportación tiene dueño: nadie cambia ni borra lo de otra persona, ni llamando a la API a mano.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { add, buy, client, denied, edit, fails, id, item, ok, person, plan, root, row } from './util.mjs'

let p, andres, sofia, nico, vodka, salmon, speaker
before(async () => {
  p = await plan()
  ;[andres, sofia, nico] = [await person(p, 'Andrés'), await person(p, 'Sofía'), await person(p, 'Nico')]
  vodka = await add(p, andres, { name: 'Vodka', unit: 'botella' })
  salmon = await add(p, sofia, { name: 'Salmón', quantity: 500, unit: 'g' })
  speaker = await add(p, nico, { name: 'Altavoz', entry_type: 'bring', shareable: true })
})

test('nadie edita ni borra lo de otra persona, aunque conozca el identificador', async () => {
  for (const [who, key] of [
    [sofia, vodka],
    [andres, salmon],
    [andres, speaker],
  ]) {
    for (const change of [
      { name: 'hack' },
      { quantity: 9 },
      { notes: 'x' },
      { brand: 'x' },
      { deleted_at: new Date().toISOString() },
      { owner_id: who.m },
      { created_by: who.m },
      { shareable: false, entry_type: 'common' },
      { visibility: 'privado' },
    ])
      denied(await edit(who, key, change), JSON.stringify(change))
  }
  assert.ok((await sofia.c.from('items').delete().eq('id', vodka)).error, 'borrado definitivo')
  const v = await row('items', vodka)
  assert.deepEqual([v.name, v.quantity, v.owner_id, v.deleted_at], ['Vodka', 1, andres.m, null])
  assert.equal((await row('items', speaker)).status, 'llevare')
})

test('no se puede añadir nada a nombre de otra persona', async () => {
  fails(await sofia.c.from('items').insert(item(p, andres, { name: 'Suplantado', created_by: sofia.m })), /a tu nombre/)
  fails(await sofia.c.from('items').insert(item(p, sofia, { name: 'Suplantado', created_by: andres.m })), /a tu nombre/)
  fails(
    await sofia.c.from('items').insert(item(p, sofia, { name: 'Encargo', assigned_to: andres.m })),
    /asignarte cosas a ti/,
  )
  const mine = id()
  ok(
    await sofia.c
      .from('items')
      .insert({ id: mine, event_id: p.E, list_id: p.L, name: 'Sin dueño', entry_type: 'product' }),
  )
  assert.equal((await row('items', mine)).owner_id, sofia.m, 'el dueño sale de la sesión')
})

test('cada cual cambia el estado de lo que lleva', async () => {
  for (const status of ['confirmado', 'preparado', 'disponible']) ok(await edit(nico, speaker, { status }))
  assert.equal((await row('items', speaker)).completed, true)
  denied(await edit(andres, speaker, { status: 'llevare' }))
  denied(await edit(andres, speaker, { completed: false }))
  ok(await edit(nico, speaker, { status: 'confirmado' }))
  assert.equal((await row('items', speaker)).completed, false)
  assert.ok((await edit(nico, speaker, { status: 'comprado' })).error, 'estado de otro tipo de cosa')
})

test('una compra la coge una persona; otra no puede quitársela', async () => {
  const beer = await add(p, andres, { name: 'Cerveza', brand: 'Heineken', quantity: 6, unit: 'lata' })
  ok(await edit(sofia, beer, { assigned_to: sofia.m }))
  assert.equal((await row('items', beer)).status, 'asignado')
  fails(await edit(nico, beer, { assigned_to: nico.m }), /Ya se encarga otra persona/)
  fails(await edit(nico, beer, { assigned_to: null }), /Ya se encarga otra persona/)
  fails(await buy(nico, p, beer, 1, { unit: 'lata' }), /Se encarga otra persona/)
  ok(await edit(sofia, beer, { assigned_to: null })) // la suelta
  fails(await edit(sofia, beer, { assigned_to: nico.m }), /asignarte cosas a ti/) // no se le encarga nada a otra persona
  ok(await edit(sofia, beer, { assigned_to: sofia.m }))
  ok(await edit(sofia, beer, { assigned_to: nico.m })) // quien la tiene sí puede traspasarla
  fails(await edit(sofia, beer, { assigned_to: null }), /Ya se encarga otra persona/)
  fails(await edit(nico, beer, { status: 'comprado' }), /registra la compra/)
  fails(await edit(nico, beer, { completed: true }), /registra la compra/)
  ok(await buy(nico, p, beer, 6, { unit: 'lata', price: 5.4 }))
  const v = await row('items', beer)
  assert.deepEqual(
    [v.completed, v.completed_by, v.bought_quantity, v.owner_id, v.brand],
    [true, nico.m, 6, andres.m, 'Heineken'],
  )
})

test('dos personas cogiendo la misma compra a la vez: solo una', async () => {
  const ice = await add(p, andres, { name: 'Hielo', unit: 'bolsa', quantity: 3 })
  const r = await Promise.all([sofia, nico].map(w => edit(w, ice, { assigned_to: w.m })))
  assert.equal(r.filter(x => !x.error).length, 1)
})

test('una tarea solo la marca quien la tiene', async () => {
  const t = await add(p, andres, { name: 'Preparar las uvas', entry_type: 'task' })
  fails(await edit(sofia, t, { completed: true }), /tarea de otra persona/)
  ok(await edit(andres, t, { completed: true }))
  assert.equal((await row('items', t)).status, 'hecho')
})

test('lo que hace quien organiza sobre algo ajeno queda registrado, y lo borrado se recupera', async () => {
  const gin = await add(p, andres, { name: 'Ginebra', unit: 'botella' })
  ok(await edit(p, gin, { quantity: 2 }))
  ok(await edit(p, gin, { deleted_at: new Date().toISOString() }))
  const log = ok(await andres.c.from('entry_audit').select('*').eq('entry_id', gin).order('created_at'))
  assert.deepEqual(
    log.map(a => [a.actor_id, a.action]),
    [
      [p.m, 'modificado'],
      [p.m, 'eliminado'],
    ],
  )
  assert.deepEqual([log[0].previous.quantity, log[0].changes.quantity], [1, 2])
  denied(await sofia.c.from('entry_audit').select('id').eq('entry_id', gin), 'registro ajeno')
  assert.ok((await andres.c.from('entry_audit').delete().eq('entry_id', gin)).error)
  assert.ok((await p.c.from('entry_audit').update({ action: 'x' }).eq('entry_id', gin)).error)
  ok(await edit(andres, gin, { deleted_at: null }))
  assert.equal((await row('items', gin)).deleted_at, null)
  // Pasado el plazo, solo quien organiza puede recuperarlo
  ok(await edit(andres, gin, { deleted_at: new Date(Date.now() - 40 * 864e5).toISOString() }))
  fails(await edit(andres, gin, { deleted_at: null }), /plazo/)
  ok(await edit(p, gin, { deleted_at: null }))
})

test('reordenar una lista no es modificar lo ajeno', async () => {
  ok(await edit(andres, speaker, { sort_order: 7 }))
  ok(await edit(andres, salmon, { sort_order: 8 }))
  assert.equal((await row('items', speaker)).sort_order, 7)
  denied(await sofia.c.from('entry_audit').select('id').eq('entry_id', salmon), 'un reorden no es una modificación')
})

test('quien compra apunta la marca que ha cogido sin cambiar la que se pidió', async () => {
  const beer = await add(p, andres, { name: 'Cerveza', brand: 'Alhambra', quantity: 6, unit: 'lata' })
  ok(await buy(sofia, p, beer, 6, { unit: 'lata', brand: 'Mahou' }))
  const v = await row('items', beer)
  assert.deepEqual([v.brand, v.status], ['Alhambra', 'comprado'])
  assert.equal(ok(await root.from('purchases').select('brand').eq('item_id', beer))[0].brand, 'Mahou')
})

test('lo privado solo lo ve su dueño, ni siquiera quien organiza', async () => {
  const s = await add(p, sofia, { name: 'Ibuprofeno', entry_type: 'bring', visibility: 'privado' })
  assert.equal(ok(await sofia.c.from('items').select('id').eq('id', s)).length, 1)
  for (const who of [andres, p]) denied(await who.c.from('items').select('id').eq('id', s))
  denied(await andres.c.from('activity').select('id').eq('subject', 'Ibuprofeno'))
  assert.ok(
    (await sofia.c.from('items').update({ shareable: true }).eq('id', s)).error,
    'privado y compartible a la vez',
  )
})

test('las listas solo las cambia quien las creó, y no se borran con cosas de otras personas', async () => {
  const L = id()
  ok(await andres.c.from('lists').insert({ id: L, event_id: p.E, name: 'Mi neceser', created_by: andres.m }))
  denied(await sofia.c.from('lists').update({ name: 'hack' }).eq('id', L).select())
  denied(await sofia.c.from('lists').update({ archived_at: new Date().toISOString() }).eq('id', L).select())
  await add(p, sofia, { name: 'Cepillo', list_id: L, entry_type: 'bring' })
  fails(
    await andres.c.from('lists').update({ deleted_at: new Date().toISOString() }).eq('id', L),
    /cosas de otras personas/,
  )
  ok(await andres.c.from('lists').update({ archived_at: new Date().toISOString() }).eq('id', L))
  fails(await andres.c.from('lists').insert({ id: id(), event_id: p.E, name: 'x', created_by: sofia.m }), /a tu nombre/)
})

test('los datos de la fiesta los cambia quien organiza', async () => {
  denied(await andres.c.from('events').update({ name: 'hack', max_members: 60 }).eq('id', p.E).select())
  ok(await p.c.from('events').update({ budget: 500 }).eq('id', p.E))
  denied(await client().from('items').select('id'))
  assert.equal(ok(await root.from('events').select('name,max_members').eq('id', p.E).single()).max_members, 20)
})

test('un recordatorio sin dueño lo marca cualquiera, pero no lo reescribe', async () => {
  const key = id()
  ok(
    await p.c
      .from('items')
      .insert({ id: key, event_id: p.E, list_id: p.L, name: 'Comprobar la tele', entry_type: 'task' }),
  )
  assert.equal((await row('items', key)).owner_id, null)
  ok(await edit(sofia, key, { status: 'hecho', completed: true }))
  assert.equal((await row('items', key)).completed, true)
  denied(await edit(sofia, key, { name: 'Otra cosa' }))
})
