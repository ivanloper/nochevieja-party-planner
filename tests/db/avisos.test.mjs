// Avisos: se crean en la misma transacción que la acción, respetan preferencias y se envían desde una cola.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { add, anon, denied, fails, id, ok, person, plan, reply, root, single, buy, edit } from './util.mjs'

after(() => single(true))
const notices = async (member, kind) =>
  ok(await root.from('notifications').select('*').eq('member_id', member).order('created_at')).filter(
    n => !kind || n.kind === kind,
  )
const signUp = async (p, nickname, c) => {
  c ??= await anon()
  return {
    c,
    r: ok(
      await c.rpc('register_member', {
        p_event: p.E,
        p_nickname: nickname,
        p_password: 'turron-2027',
        p_device: 'Pruebas',
      }),
    ),
  }
}
const device = async who => {
  const endpoint = 'https://push.example.test/' + id()
  ok(
    await who.c
      .from('push_subscriptions')
      .insert({ endpoint, p256dh: 'clave', auth: 'secreto', device_name: 'Android · Chrome' }),
  )
  return endpoint
}
const claimFor = async (...members) => ok(await root.rpc('push_claim')).filter(m => members.includes(m.member_id))
const ago = (member, minutes) =>
  root
    .from('notifications')
    .update({ created_at: new Date(Date.now() - minutes * 60000).toISOString() })
    .eq('member_id', member)
    .eq('push_state', 'pendiente')

test('quien se apunta genera un aviso prioritario para quien organiza, y no para sí', async () => {
  const p = await plan('Tomás'),
    { r } = await signUp(p, 'Andrés')
  assert.equal(r.ok, true, r.error)
  const [n, ...more] = await notices(p.m, 'participant.joined')
  assert.equal(more.length, 0)
  assert.deepEqual(
    [n.title, n.body, n.route, n.priority, n.push_state, n.read_at],
    ['¡Nuevo participante! 🎉', 'Andrés se ha unido a Nochevieja', '/participantes/', true, 'pendiente', null],
  )
  assert.equal((await notices(r.member_id)).length, 0)
})

test('repetir el alta desde el mismo móvil, tras un corte, no duplica nada', async () => {
  const p = await plan(),
    first = await signUp(p, 'Andrés'),
    again = await signUp(p, ' andrés ', first.c)
  assert.deepEqual([again.r.ok, again.r.member_id], [true, first.r.member_id])
  assert.equal(ok(await root.from('members').select('id').eq('event_id', p.E)).length, 2)
  assert.equal((await notices(p.m, 'participant.joined')).length, 1)
  const other = await signUp(p, 'Otra persona', first.c)
  assert.equal(other.r.ok, false, 'no sirve para apuntar a otra persona desde el mismo móvil')
})

test('un producto nuevo avisa a los demás, no a quien lo añade; lo privado no avisa', async () => {
  const p = await plan('Tomás'),
    sofia = await person(p, 'Sofía'),
    andres = await person(p, 'Andrés')
  await add(p, sofia, { name: 'Salmón' })
  await add(p, sofia, { name: 'Sorpresa', visibility: 'privado' })
  for (const who of [p.m, andres.m]) {
    const l = await notices(who, 'product.created')
    assert.deepEqual(
      l.map(n => [n.title, n.body, n.route]),
      [['Nuevo producto añadido', 'Sofía ha añadido Salmón', `/listas/ver/?id=${p.L}`]],
    )
  }
  assert.equal((await notices(sofia.m, 'product.created')).length, 0)
})

test('una lista nueva y una aportación llegan con su enlace', async () => {
  const p = await plan(),
    sofia = await person(p, 'Sofía'),
    L = id()
  ok(await sofia.c.from('lists').insert({ id: L, event_id: p.E, name: 'Tecnología', created_by: sofia.m }))
  assert.equal((await notices(p.m, 'list.created'))[0].route, `/listas/ver/?id=${L}`)
  await add(p, sofia, { name: 'Altavoz', entry_type: 'bring', shareable: true, status: 'llevare' })
  const [n] = await notices(p.m, 'contribution.created')
  assert.deepEqual([n.body, n.route], ['Sofía lleva Altavoz', `/participantes/ver/?id=${sofia.m}`])
})

test('las preferencias se respetan', async () => {
  const p = await plan(),
    sofia = await person(p, 'Sofía'),
    andres = await person(p, 'Andrés')
  ok(
    await andres.c
      .from('notification_preferences')
      .upsert({ member_id: andres.m, event_id: p.E, category: 'productos', in_app: false, push: false }),
  )
  await add(p, sofia, { name: 'Vodka' })
  assert.equal((await notices(andres.m, 'product.created')).length, 0)
  assert.equal((await notices(p.m, 'product.created')).length, 1)
  denied(
    await sofia.c
      .from('notification_preferences')
      .upsert({ member_id: andres.m, event_id: p.E, category: 'listas', in_app: false, push: false })
      .select(),
    'cambiar las preferencias de otra persona',
  )
})

test('a quien se le encarga algo le llega en primera persona y sin agrupar', async () => {
  const p = await plan('Tomás'),
    sofia = await person(p, 'Sofía')
  const hielo = await add(p, { c: p.c, m: p.m }, { name: 'Hielo' })
  ok(await edit({ c: p.c }, hielo, { assigned_to: sofia.m }))
  const [n] = await notices(sofia.m, 'purchase.assigned')
  assert.deepEqual([n.body, n.priority], ['Tomás te ha encargado Hielo', true])
})

test('una compra registrada solo interrumpe a quien organiza y a quien pidió ese producto', async () => {
  const p = await plan('Tomás'),
    sofia = await person(p, 'Sofía'),
    andres = await person(p, 'Andrés'),
    adrian = await person(p, 'Adrián')
  const uvas = await add(p, { c: p.c, m: p.m }, { name: 'Uvas' })
  ok(await reply(sofia, p, uvas, { quantity: 2 }))
  ok(await buy(andres, p, uvas, 1))
  assert.equal((await notices(p.m, 'purchase.recorded'))[0].push_state, 'pendiente')
  assert.equal((await notices(sofia.m, 'purchase.recorded'))[0].push_state, 'pendiente')
  assert.equal((await notices(adrian.m, 'purchase.recorded'))[0].push_state, 'no')
})

test('la cola agrupa lo repetitivo, manda al momento lo prioritario y no lo manda dos veces', async () => {
  const p = await plan('Tomás'),
    sofia = await person(p, 'Sofía'),
    owner = { c: p.c, m: p.m }
  const endpoint = await device(owner)
  await claimFor(p.m)
  for (const name of ['Vodka', 'Cerveza', 'Hielo']) await add(p, sofia, { name })
  assert.equal((await claimFor(p.m)).length, 0, 'lo no urgente espera unos minutos para agruparse')
  await signUp(p, 'Andrés')
  const now = await claimFor(p.m)
  assert.deepEqual(
    now.map(m => [m.title, m.urgent]),
    [['¡Nuevo participante! 🎉', true]],
  )
  assert.equal(now[0].subs[0].endpoint, endpoint)
  ok(await ago(p.m, 3))
  const [grouped, ...rest] = await claimFor(p.m)
  assert.equal(rest.length, 0)
  assert.equal(grouped.body, '3 nuevos productos añadidos a la compra del grupo')
  assert.equal(grouped.ids.length, 3)
  assert.equal((await claimFor(p.m)).length, 0, 'lo reclamado no se vuelve a entregar')
  ok(
    await root.rpc('push_done', {
      p_results: [{ ids: grouped.ids, subscription_id: grouped.subs[0].id, ok: true, status: 201 }],
    }),
  )
  const sent = (await notices(p.m, 'product.created')).map(n => n.push_state)
  assert.deepEqual(sent, ['enviada', 'enviada', 'enviada'])
})

test('un envío fallido se reintenta, y un dispositivo caducado se elimina', async () => {
  const p = await plan('Tomás'),
    owner = { c: p.c, m: p.m },
    endpoint = await device(owner)
  await signUp(p, 'Andrés')
  let [m] = await claimFor(p.m)
  ok(
    await root.rpc('push_done', { p_results: [{ ids: m.ids, subscription_id: m.subs[0].id, ok: false, status: 500 }] }),
  )
  ;[m] = await claimFor(p.m)
  assert.ok(m, 'se reintenta')
  ok(
    await root.rpc('push_done', { p_results: [{ ids: m.ids, subscription_id: m.subs[0].id, ok: false, status: 410 }] }),
  )
  assert.equal(ok(await root.from('push_subscriptions').select('id').eq('endpoint', endpoint)).length, 0)
})

test('silenciar calla lo no esencial, pero no lo prioritario ni la bandeja', async () => {
  const p = await plan('Tomás'),
    sofia = await person(p, 'Sofía'),
    owner = { c: p.c, m: p.m }
  await device(owner)
  await claimFor(p.m)
  ok(
    await p.c.from('notification_settings').upsert({
      member_id: p.m,
      event_id: p.E,
      pause_until: new Date(Date.now() + 3600e3).toISOString(),
      group_minutes: 0,
    }),
  )
  await add(p, sofia, { name: 'Vodka' })
  assert.equal((await claimFor(p.m)).length, 0)
  assert.equal((await notices(p.m, 'product.created'))[0].push_state, 'silenciada')
  await signUp(p, 'Andrés')
  assert.equal((await claimFor(p.m)).length, 1)
})

test('cada cual ve y marca solo sus avisos; la cola es solo del servidor', async () => {
  const p = await plan('Tomás'),
    sofia = await person(p, 'Sofía'),
    andres = await person(p, 'Andrés')
  await add(p, sofia, { name: 'Vodka' })
  const mine = ok(await andres.c.from('notifications').select('member_id'))
  assert.ok(mine.length && mine.every(n => n.member_id === andres.m))
  denied(
    await andres.c.from('notifications').update({ read_at: new Date().toISOString() }).eq('member_id', p.m).select(),
    'marcar los avisos de otra persona',
  )
  ok(await andres.c.rpc('mark_read', { p_event: p.E }))
  assert.ok((await notices(andres.m)).every(n => n.read_at))
  assert.ok((await notices(p.m)).every(n => !n.read_at))
  fails(await andres.c.rpc('push_claim'), /permission denied/i, 'la cola de envío')
  denied(await andres.c.from('notification_delivery_log').select('id'), 'el registro de envíos')
})

test('las incidencias de acceso son de quien organiza y tres claves mal puestas no avisan, cinco sí', async () => {
  const p = await plan('Tomás'),
    { r } = await signUp(p, 'Andrés ' + id().slice(0, 5)),
    stranger = await anon()
  const user = ok(await root.from('members').select('username').eq('id', r.member_id).single()).username
  for (let i = 0; i < 5; i++) {
    ok(await stranger.rpc('recover_access', { p_username: user, p_code: 'mala-clave', p_device: 'x' }))
    assert.equal((await notices(p.m, 'access.incident')).length, i < 4 ? 0 : 1)
  }
  const report = ok(await p.c.rpc('access_report', { p_event: p.E }))
  assert.deepEqual(report.failed, [{ member_id: r.member_id, attempts: 5 }])
  const andres = await person(p, 'Hugo')
  fails(await andres.c.rpc('access_report', { p_event: p.E }), /permitido/)
})

test('la prueba de aviso llega a quien la pide', async () => {
  const p = await plan('Tomás'),
    sofia = await person(p, 'Sofía')
  await device(sofia)
  ok(await sofia.c.rpc('test_notification', { p_event: p.E }))
  const [m] = await claimFor(sofia.m)
  assert.deepEqual([m.title, m.urgent], ['Aviso de prueba 🔔', true])
  assert.equal((await notices(p.m, 'test')).length, 0)
})

test('lo que lleva horas esperando no suena de golpe al activar las notificaciones', async () => {
  const p = await plan('Tomás')
  await signUp(p, 'Andrés')
  ok(await ago(p.m, 13 * 60))
  await device({ c: p.c, m: p.m })
  assert.equal((await claimFor(p.m)).length, 0)
  assert.equal((await notices(p.m, 'participant.joined'))[0].push_state, 'silenciada')
})
