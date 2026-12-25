// Looks y playlists que añade el grupo: se comparten, y solo los cambia quien los creó o quien organiza
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { anon, denied, fails, id, ok, person, plan, row } from './util.mjs'

const look = (p, who, data = {}) => ({
  id: id(),
  event_id: p.E,
  gender: 'mujer',
  title: 'Lentejuelas',
  items: ['Vestido de lentejuelas'],
  created_by: who.m,
  ...data,
})
const list = (p, who, data = {}) => ({
  id: id(),
  event_id: p.E,
  title: 'Fiesta 2027',
  url: 'https://open.spotify.com/playlist/abc',
  created_by: who.m,
  ...data,
})

for (const [table, make] of [
  ['looks', look],
  ['playlists', list],
]) {
  test(`${table}: lo ve todo el grupo y solo lo cambia quien lo añadió o quien organiza`, async () => {
    const p = await plan(),
      ana = await person(p, 'Ana', 'ana'),
      leo = await person(p, 'Leo', 'leo'),
      v = make(p, ana)
    ok(await ana.c.from(table).insert(v))
    assert.equal(ok(await leo.c.from(table).select('title').eq('id', v.id))[0].title, v.title)
    denied(await leo.c.from(table).update({ title: 'Cambiado' }).eq('id', v.id).select(), 'otra persona lo edita')
    ok(await p.c.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', v.id))
    assert.ok((await row(table, v.id)).deleted_at)
  })

  test(`${table}: nadie de fuera lo ve ni lo añade, y no se crea a nombre de otra persona`, async () => {
    const p = await plan(),
      ana = await person(p, 'Ana', 'ana'),
      leo = await person(p, 'Leo', 'leo'),
      v = make(p, ana),
      outsider = await anon()
    ok(await ana.c.from(table).insert(v))
    denied(await outsider.from(table).select('id').eq('id', v.id), 'alguien de fuera lo lee')
    fails(await outsider.from(table).insert(make(p, ana)), /row-level security|permission|Solo puedes/i)
    fails(await leo.c.from(table).insert(make(p, ana)), /Solo puedes crear cosas a tu nombre/)
  })
}

test('una playlist solo admite enlaces web', async () => {
  const p = await plan(),
    ana = await person(p, 'Ana', 'ana')
  for (const url of ['javascript:alert(1)', 'spotify.com/x', 'https://con espacios.com', ''])
    fails(await ana.c.from('playlists').insert(list(p, ana, { url })), /violates check constraint/)
})
