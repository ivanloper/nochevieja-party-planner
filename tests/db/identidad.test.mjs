// Identidad sin correo ni Google: 20 participantes, invitaciones de un solo uso y recuperación.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addMember,
  anon,
  claim,
  client,
  denied,
  fails,
  id,
  invite,
  ok,
  person,
  plan,
  root,
  row,
  add,
  single,
} from './util.mjs'

test('20 participantes, cada uno con su código, y ni uno más', async () => {
  const p = await plan(),
    people = []
  for (let n = 2; n <= 20; n++) people.push(await person(p, 'Persona ' + n))
  const members = ok(await people[0].c.from('members').select('id,display_name,claimed_at').eq('event_id', p.E))
  assert.equal(members.length, 20)
  assert.equal(members.filter(m => m.claimed_at).length, 20)
  fails(await p.c.from('members').insert({ id: id(), event_id: p.E, display_name: 'Persona 21' }), /Ya sois 20/)
  // La sesión sobrevive: al renovar el token sigue siendo la misma persona
  const last = people.at(-1)
  ok(await last.c.auth.refreshSession())
  assert.equal(ok(await last.c.from('members').select('id').eq('id', last.m)).length, 1)
  assert.equal(ok(await p.c.from('members').select('id').eq('event_id', p.E)).length, 20)
})

test('dos altas a la vez para la última plaza: entra una sola', async () => {
  const p = await plan()
  for (let n = 2; n <= 19; n++) await addMember(p, 'P' + n)
  const r = await Promise.all(
    ['A', 'B'].map(n => p.c.from('members').insert({ id: id(), event_id: p.E, display_name: n })),
  )
  assert.equal(r.filter(x => !x.error).length, 1)
})

test('no hay dos apodos iguales, y cada persona cambia solo el suyo', async () => {
  const p = await plan(),
    andres = await person(p, 'Andrés Luis')
  for (const name of ['andres luis', '  ANDRES   LUIS ', 'organizadora'])
    fails(await p.c.from('members').insert({ id: id(), event_id: p.E, display_name: name }), /apodo ya lo tiene/, name)
  ok(await andres.c.from('members').update({ display_name: 'Hugo' }).eq('id', andres.m))
  const sofia = await person(p, 'Sofía')
  denied(await sofia.c.from('members').update({ display_name: 'Otro' }).eq('id', andres.m).select())
  fails(await sofia.c.from('members').update({ display_name: ' hugo ' }).eq('id', sofia.m), /apodo ya lo tiene/)
  ok(await andres.c.from('members').update({ avatar: '🦌', diet: 'vegetariano' }).eq('id', andres.m))
})

test('el apodo no da acceso: sin código no se ve nada', async () => {
  const p = await plan(),
    andres = await person(p, 'Andrés'),
    stranger = await anon()
  for (const t of [
    'events',
    'members',
    'items',
    'lists',
    'activity',
    'invitations',
    'entry_coverage',
    'entry_audit',
    'polls',
    'poll_votes',
    'responses',
    'purchase_members',
    'purchases',
    'participant_sessions',
    'recovery_codes',
  ]) {
    denied(await stranger.from(t).select('event_id').limit(1), t)
    denied(await client().from(t).select('*').limit(1), 'anon ' + t)
  }
  assert.equal((await claim(stranger, 'Andrés')).ok, false)
  assert.equal((await claim(stranger, '')).ok, false)
  fails(await stranger.rpc('invite_member', { p_member: andres.m }), /Solo quien organiza/)
  fails(await stranger.rpc('reset_member', { p_member: andres.m }), /no permitido/)
  denied(await stranger.from('members').update({ avatar: '💀' }).eq('id', andres.m).select())
})

test('el código es de un solo uso y no se guarda en claro', async () => {
  const p = await plan(),
    m = await addMember(p, 'Sofía'),
    code = await invite(p.c, m)
  assert.match(code, /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/)
  const peek = ok(await client().rpc('peek_invite', { p_code: code.toLowerCase().replaceAll('-', ' ') }))
  assert.deepEqual([peek.name, peek.event], ['Sofía', 'Nochevieja'])
  const mine = await anon()
  assert.equal((await claim(mine, code)).ok, true)
  assert.equal((await claim(mine, code)).ok, true, 'reintento tras un corte')
  assert.equal((await claim(await anon(), code)).ok, false, 'reutilizado')
  assert.equal(ok(await client().rpc('peek_invite', { p_code: code })), null)
  const stored = ok(await root.from('invitations').select('*').eq('member_id', m))
  assert.ok(!JSON.stringify(stored).includes(code.replaceAll('-', '')))
  assert.ok((await p.c.from('invitations').select('token_hash')).error)
  denied(await mine.from('invitations').select('id'))
})

test('un código nuevo anula el anterior, y revocar el acceso conserva lo aportado', async () => {
  const p = await plan(),
    m = await addMember(p, 'Nico'),
    old = await invite(p.c, m),
    code = await invite(p.c, m)
  assert.equal((await claim(await anon(), old)).ok, false)
  const c = await anon()
  assert.equal((await claim(c, code)).ok, true)
  const speaker = await add(p, { c, m }, { name: 'Altavoz', entry_type: 'bring' })
  ok(await p.c.rpc('reset_member', { p_member: m }))
  denied(await c.from('items').select('id'), 'sigue entrando tras revocar')
  assert.equal((await row('items', speaker)).owner_id, m)
  const again = await anon()
  assert.equal((await claim(again, await invite(p.c, m))).ok, true)
  assert.equal(ok(await again.from('items').select('id').eq('owner_id', m)).length, 1)
})

test('las invitaciones las crea quien organiza, y una segunda no echa al primer dispositivo', async () => {
  const p = await plan(),
    andres = await person(p, 'Andrés'),
    sofia = await person(p, 'Sofía')
  fails(await andres.c.rpc('invite_member', { p_member: sofia.m }), /Solo quien organiza/)
  fails(await andres.c.rpc('invite_member', { p_member: andres.m }), /Solo quien organiza/)
  const code = await invite(p.c, andres.m),
    phone = await anon()
  assert.equal((await claim(phone, code)).member_id, andres.m)
  assert.equal(ok(await andres.c.from('members').select('id').eq('id', andres.m)).length, 1)
  ok(await p.c.rpc('invite_member', { p_member: andres.m }))
  fails(await phone.from('members').update({ role: 'owner' }).eq('id', andres.m), /no permitido/)
  // Un móvil que ya es de alguien no puede quedarse con otra identidad
  const r = await claim(sofia.c, await invite(p.c, await addMember(p, 'Lola')))
  assert.equal(r.ok, false)
  assert.match(r.error, /ya está dentro como Sofía/)
})

test('los intentos fallidos se frenan', async () => {
  const p = await plan(),
    code = await invite(p.c, await addMember(p, 'Nico')),
    c = await anon()
  for (let i = 0; i < 8; i++) assert.equal((await claim(c, 'AAAA-AAAA-000' + i)).ok, false)
  const r = await claim(c, code)
  assert.equal(r.ok, false)
  assert.match(r.error, /Demasiados intentos/)
  assert.equal((await claim(await anon(), code)).ok, true)
})

test('pertenecer a un plan no abre ningún otro', async () => {
  const a = await plan(),
    b = await plan(),
    andres = await person(a, 'Andrés')
  const secret = await add(b, b, { name: 'Secreto' })
  denied(await andres.c.from('items').select('id').eq('event_id', b.E))
  denied(await andres.c.from('members').select('id').eq('event_id', b.E))
  assert.ok(
    (await andres.c.from('items').insert({ id: id(), event_id: b.E, list_id: b.L, name: 'x', entry_type: 'common' }))
      .error,
  )
  assert.ok(
    (
      await andres.c
        .from('items')
        .insert({ id: id(), event_id: a.E, list_id: b.L, name: 'cruce', entry_type: 'common' })
    ).error,
  )
  denied(await andres.c.from('items').update({ name: 'robado' }).eq('id', secret).select())
  fails(await andres.c.rpc('invite_member', { p_member: b.m }), /Solo quien organiza/)
})

test('reenviar tras un corte de red no falla ni duplica nada', async () => {
  // El primer envío puede seguir en marcha en el servidor cuando llega el reintento
  await single(false)
  const c = await anon(),
    E = id(),
    m = id()
  const send = () =>
    c.rpc('create_event', { p_event: { id: E, name: 'Con reintento' }, p_member: { id: m, display_name: 'Ana' } })
  for (const r of await Promise.all([send(), send(), send(), send()])) assert.equal(r.error?.message, undefined)
  ok(await send())
  assert.equal(ok(await root.from('members').select('id').eq('event_id', E)).length, 1)
  // Y la identidad ajena sigue sin poder apropiarse de ese identificador
  const other = await anon()
  fails(
    await other.rpc('create_event', {
      p_event: { id: E, name: 'Mío' },
      p_member: { id: id(), display_name: 'Intruso' },
    }),
    /no disponible/,
  )
})
