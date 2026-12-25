// Usuario permanente, sesiones, código de recuperación, catálogo con respuestas, compra común y compras.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import {
  add,
  addMember,
  anon,
  buy,
  claim,
  client,
  denied,
  fails,
  id,
  invite,
  join,
  ok,
  person,
  plan,
  reply,
  root,
  row,
  single,
  userOf,
  edit,
} from './util.mjs'

after(() => single(true))
// El freno cuenta los fallos por usuario durante 15 minutos: cada ejecución usa el suyo para poder repetirse
const recover = async (c, user, code) =>
  ok(await c.rpc('recover_access', { p_username: user, p_code: code, p_device: 'Otro móvil' }))

test('cada plaza tiene un usuario permanente: se deriva del nombre y no se repite', async () => {
  const p = await plan('Tomás'),
    a = await addMember(p, 'Andrés Luis'),
    b = await addMember(p, 'Andres-Luis Dos', 'andres.luis'.toUpperCase()).catch(e => e)
  assert.equal(await userOf(p.m), 'tomas')
  assert.equal(await userOf(a), 'andres.luis')
  assert.match(String(b.message ?? b), /usuario|unique|duplicate/i)
  assert.equal(
    await userOf(await addMember(p, 'Andrés Luis!')),
    'andres.luis2',
    'dos apodos parecidos no comparten usuario',
  )
})

test('el apodo lo cambia su dueño; el usuario no lo cambia nadie por la puerta de atrás', async () => {
  const p = await plan(),
    andres = await person(p, 'Andrés'),
    sofia = await person(p, 'Sofía')
  ok(await andres.c.from('members').update({ display_name: 'Hugo' }).eq('id', andres.m))
  assert.equal(await userOf(andres.m), 'andres')
  denied(await sofia.c.from('members').update({ display_name: 'Hackeado' }).eq('id', andres.m).select())
  fails(await andres.c.from('members').update({ username: 'hugo' }).eq('id', andres.m), /usuario no se puede cambiar/)
  fails(await p.c.from('members').update({ username: 'hugo' }).eq('id', andres.m), /usuario no se puede cambiar/)
  fails(await andres.c.rpc('rename_user', { p_member: andres.m, p_username: 'hugo' }), /organiza/)
  const before = await add(p, andres, { name: 'Altavoz', entry_type: 'bring' })
  ok(await p.c.rpc('rename_user', { p_member: andres.m, p_username: 'pepito', p_reason: 'Se registró mal' }))
  assert.equal(await userOf(andres.m), 'pepito')
  assert.equal((await row('items', before)).owner_id, andres.m, 'las relaciones no se rompen')
  const log = ok(await root.from('entry_audit').select('*').eq('entity', 'members').eq('entry_id', andres.m))
  assert.ok(
    log.some(
      l => l.previous.username === 'andres' && l.changes.username === 'pepito' && l.reason === 'Se registró mal',
    ),
  )
})

test('solo hay un plan: nadie puede montarse otro', async () => {
  await plan()
  await single(true)
  const c = await anon()
  fails(
    await c.rpc('create_event', {
      p_event: { id: id(), name: 'Intruso' },
      p_member: { id: id(), display_name: 'Intruso' },
    }),
    /ya está creado/,
  )
  await single(false)
})

test('al entrar se puede elegir apodo y el usuario se mantiene', async () => {
  const p = await plan(),
    m = await addMember(p, 'Andrés'),
    code = await invite(p.c, m)
  const peek = ok(await client().rpc('peek_invite', { p_code: code }))
  assert.equal(peek.username, 'andres')
  assert.equal((await claim(await anon(), code, 'Hugo')).ok, true)
  assert.deepEqual([(await row('members', m)).display_name, await userOf(m)], ['Hugo', 'andres'])
})

test('código de recuperación: entra con usuario y código, rota y protege de intentos', async () => {
  const user = 'andres.' + id().slice(0, 8),
    p = await plan(),
    andres = await person(p, 'Andrés', user)
  const first = ok(await andres.c.rpc('new_recovery_code', { p_event: p.E }))
  assert.match(first, /^([0-9A-Z]{4}-){3}[0-9A-Z]{4}$/)
  const phone = await anon()
  assert.equal((await recover(phone, 'sofia', first)).ok, false, 'usuario equivocado')
  assert.equal((await recover(phone, user, 'AAAA-AAAA-AAAA-AAAA')).ok, false)
  const r = await recover(phone, '  ' + user.toUpperCase() + ' ', first)
  assert.deepEqual([r.ok, r.member_id], [true, andres.m])
  assert.equal(ok(await phone.from('members').select('id').eq('id', andres.m)).length, 1)
  assert.equal(
    ok(await andres.c.from('members').select('id').eq('id', andres.m)).length,
    1,
    'el móvil anterior sigue dentro',
  )
  const second = ok(await andres.c.rpc('new_recovery_code', { p_event: p.E }))
  assert.equal((await recover(await anon(), user, first)).ok, false, 'el anterior queda revocado')
  assert.equal((await recover(await anon(), user, second)).ok, true)
  assert.ok(
    !JSON.stringify(ok(await root.from('recovery_codes').select('*').eq('member_id', andres.m))).includes(
      second.replaceAll('-', ''),
    ),
  )
  assert.ok((await andres.c.from('recovery_codes').select('code_hash')).error)
  const bad = await anon()
  for (let i = 0; i < 8; i++) await recover(bad, user, 'BBBB-BBBB-BBBB-000' + i)
  assert.match((await recover(bad, user, second)).error, /Demasiados intentos/)
})

test('sesiones: se listan las propias y se pueden revocar', async () => {
  const user = 'andres.' + id().slice(0, 8),
    p = await plan(),
    andres = await person(p, 'Andrés', user),
    sofia = await person(p, 'Sofía')
  const code = ok(await andres.c.rpc('new_recovery_code', { p_event: p.E })),
    tablet = await anon()
  await recover(tablet, user, code)
  const mine = ok(await andres.c.from('participant_sessions').select('*').eq('member_id', andres.m))
  assert.equal(mine.filter(s => !s.revoked_at).length, 2)
  denied(await sofia.c.from('participant_sessions').select('id').eq('member_id', andres.m), 'sesiones ajenas')
  fails(await sofia.c.rpc('revoke_session', { p_session: mine[0].id }), /no permitido/)
  assert.ok(
    (
      await andres.c
        .from('participant_sessions')
        .insert({ event_id: p.E, member_id: p.m, auth_user_id: mine[0].auth_user_id })
    ).error,
    'no se fabrica una sesión',
  )
  ok(await andres.c.rpc('revoke_other_sessions', { p_event: p.E }))
  denied(await tablet.from('members').select('id'), 'la otra sesión sigue dentro')
  assert.equal(ok(await andres.c.from('members').select('id').eq('id', andres.m)).length, 1)
  ok(await p.c.rpc('reset_member', { p_member: andres.m }))
  denied(await andres.c.from('members').select('id'))
  assert.equal((await recover(await anon(), user, code)).ok, false, 'revocar también anula el código')
})

test('la caducidad de la sesión la fija quien organiza, y nunca llega antes de la fiesta', async () => {
  const p = await plan(),
    floor = Date.parse((await row('events', p.E)).event_date) + 15 * 864e5
  const expiry = async (days, name) => {
    ok(await p.c.from('events').update({ session_days: days }).eq('id', p.E))
    const j = await person(p, name)
    return {
      j,
      at: Date.parse(
        ok(await root.from('participant_sessions').select('expires_at').eq('member_id', j.m).single()).expires_at,
      ),
    }
  }
  const long = await expiry(200, 'Andrés'),
    short = await expiry(1, 'Sofía')
  assert.ok(Math.abs((long.at - Date.now()) / 864e5 - 200) < 0.1, 'no respeta los 200 días')
  assert.ok(short.at >= floor, 'caduca antes de la fiesta')
  denied(
    await long.j.c.from('events').update({ session_days: 400 }).eq('id', p.E).select(),
    'un participante alarga las sesiones',
  )
})

test('catálogo: cada respuesta es de quien la da', async () => {
  const p = await plan(),
    andres = await person(p, 'Andrés'),
    sofia = await person(p, 'Sofía'),
    adrian = await person(p, 'Adrián')
  const beer = await add(p, andres, { name: 'Heineken', category: 'bebidas' })
  assert.equal(ok(await adrian.c.from('items').select('id').eq('id', beer)).length, 1)
  ok(await reply(sofia, p, beer, { quantity: 12, unit: 'lata' }))
  ok(await reply(adrian, p, beer, { response: 'paso' }))
  ok(await reply(andres, p, beer, { quantity: 6, unit: 'lata', brand: 'Heineken' }))
  ok(await reply(adrian, p, beer, { response: 'quiero', quantity: 1, unit: 'pack' }))
  const all = ok(await root.from('responses').select('*').eq('item_id', beer))
  assert.equal(all.length, 3)
  denied(await andres.c.from('responses').update({ quantity: 1 }).eq('id', `${beer}:${sofia.m}`).select())
  assert.ok((await reply(andres, p, beer, { quantity: 1 }, sofia.m)).error, 'Andrés responde por Sofía')
  assert.ok(
    (
      await andres.c
        .from('responses')
        .insert({ id: `${beer}:${sofia.m}`, event_id: p.E, item_id: beer, member_id: andres.m, response: 'quiero' })
    ).error,
    'ocupa el identificador de otra persona',
  )
  fails(await sofia.c.from('items').update({ name: 'Amstel' }).eq('id', beer), /quien lo ha añadido/)
  denied(
    await sofia.c
      .from('items')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', beer)
      .select()
      .then(r => (r.error ? { data: [] } : r)),
  )
  assert.equal((await row('items', beer)).name, 'Heineken')
  ok(await p.c.from('responses').update({ quantity: 10 }).eq('id', `${beer}:${sofia.m}`))
  assert.ok(
    ok(await sofia.c.from('entry_audit').select('*').eq('entity', 'responses')).some(
      l => String(l.changes.quantity) === '10',
    ),
    'lo que cambia el organizador queda registrado',
  )
})

test('compra común: participantes relacionados y cada uno confirma lo suyo', async () => {
  const p = await plan(),
    andres = await person(p, 'Andrés'),
    sofia = await person(p, 'Sofía'),
    adrian = await person(p, 'Adrián')
  const vodka = await add(p, andres, { name: 'Vodka', entry_type: 'common', quantity: 3, unit: 'botella' })
  ok(await join(andres, p, vodka, andres.m, { status: 'confirmado' }))
  ok(await join(andres, p, vodka, sofia.m))
  ok(await join(andres, p, vodka, adrian.m))
  assert.ok(
    (await join(andres, p, vodka, sofia.m, { status: 'confirmado' })).error ??
      (await row('purchase_members', `${vodka}:${sofia.m}`)).status === 'invitado',
    'Andrés confirma por Sofía',
  )
  denied(
    await andres.c
      .from('purchase_members')
      .update({ status: 'confirmado' })
      .eq('id', `${vodka}:${sofia.m}`)
      .select()
      .then(r => (r.error ? { data: [] } : r)),
  )
  ok(await sofia.c.from('purchase_members').update({ status: 'confirmado' }).eq('id', `${vodka}:${sofia.m}`))
  const state = ok(await root.from('purchase_members').select('member_id,status').eq('item_id', vodka))
  assert.deepEqual(state.map(s => s.status).sort(), ['confirmado', 'confirmado', 'invitado'])
  assert.equal(
    (
      await root
        .from('purchase_members')
        .insert({ id: `${vodka}:${sofia.m}`, event_id: p.E, item_id: vodka, member_id: sofia.m })
    ).error?.code,
    '23505',
    'dos veces la misma persona',
  )
  denied(
    await sofia.c
      .from('purchase_members')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', `${vodka}:${adrian.m}`)
      .select()
      .then(r => (r.error ? { data: [] } : r)),
  )
})

test('compras: quién compra queda aparte de quién lo creó, sin pasarse sin avisar', async () => {
  const p = await plan(),
    andres = await person(p, 'Andrés'),
    sofia = await person(p, 'Sofía'),
    adrian = await person(p, 'Adrián')
  const beer = await add(p, andres, { name: 'Heineken' })
  ok(await reply(sofia, p, beer, { quantity: 4, unit: 'botella' }))
  ok(await sofia.c.from('items').update({ assigned_to: sofia.m }).eq('id', beer))
  assert.equal((await row('items', beer)).status, 'asignado')
  fails(await adrian.c.from('items').update({ assigned_to: adrian.m }).eq('id', beer), /Ya se encarga/)
  fails(await buy(adrian, p, beer, 1, { unit: 'botella' }), /Se encarga otra persona/)
  ok(await buy(sofia, p, beer, 2, { unit: 'botella' }))
  let it = await row('items', beer)
  assert.deepEqual([it.status, it.completed, it.owner_id], ['parcial', false, andres.m])
  fails(await buy(sofia, p, beer, 3, { unit: 'botella' }), /excedente/)
  ok(await buy(sofia, p, beer, 2, { unit: 'botella' }))
  it = await row('items', beer)
  assert.deepEqual([it.status, it.completed, it.completed_by], ['comprado', true, sofia.m])
  ok(await buy(sofia, p, beer, 1, { unit: 'botella', surplus: true }))
  const mine = ok(await andres.c.from('purchases').select('*').eq('member_id', sofia.m))
  assert.equal(
    mine.reduce((s, x) => s + x.quantity, 0),
    5,
  )
  denied(
    await adrian.c
      .from('purchases')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', mine[0].id)
      .select()
      .then(r => (r.error ? { data: [] } : r)),
  )
  assert.ok(
    (
      await adrian.c
        .from('purchases')
        .insert({ id: id(), event_id: p.E, item_id: beer, member_id: sofia.m, quantity: 1, surplus: true })
    ).error,
    'compra a nombre de otra persona',
  )
  ok(await sofia.c.from('purchases').update({ delivered_at: new Date().toISOString() }).eq('item_id', beer))
  assert.equal((await row('items', beer)).status, 'recibido')
  ok(await sofia.c.from('purchases').update({ deleted_at: new Date().toISOString() }).eq('item_id', beer))
  it = await row('items', beer)
  assert.deepEqual([it.status, it.completed], ['asignado', false])
})

test('dos compras a la vez no superan lo pedido', async () => {
  const p = await plan(),
    andres = await person(p, 'Andrés')
  const ice = await add(p, andres, { name: 'Hielo', entry_type: 'common', quantity: 2, unit: 'bolsa' })
  const r = await Promise.all([1, 2, 3].map(() => buy(andres, p, ice, 2, { unit: 'bolsa' })))
  assert.equal(r.filter(x => !x.error).length, 1)
  assert.equal(ok(await root.from('purchases').select('id').eq('item_id', ice)).length, 1)
})

test('los estados retirados ya no existen', async () => {
  const p = await plan()
  const x = await add(p, p, { name: 'Pan', entry_type: 'common' })
  for (const status of ['no_disponible', 'cancelado'])
    assert.ok(
      (await root.from('items').update({ status }).eq('id', x)).error || (await row('items', x)).status !== status,
      status,
    )
})

test('las 20 personas a la vez: cada respuesta se guarda, y solo una se queda la compra', async () => {
  const p = await plan(),
    everyone = [{ c: p.c, m: p.m }]
  for (let i = 2; i <= 20; i++) everyone.push(await person(p, `Persona ${i}`))
  const beer = await add(p, everyone[1], { name: 'Cerveza' })
  const answers = await Promise.all(everyone.map((who, i) => reply(who, p, beer, { quantity: i + 1 })))
  assert.equal(answers.filter(r => !r.error).length, 20, answers.find(r => r.error)?.error.message)
  const saved = ok(await root.from('responses').select('quantity').eq('item_id', beer))
  assert.deepEqual([saved.length, saved.reduce((n, r) => n + Number(r.quantity), 0)], [20, 210])
  // Quien organiza puede reasignar (queda auditado): la carrera es entre las 16 personas participantes
  const takes = await Promise.all(everyone.slice(1).map(who => edit(who, beer, { assigned_to: who.m })))
  assert.equal(takes.filter(r => !r.error && r.data.length === 1).length, 1, 'la compra la tiene que coger una sola')
})
