// Registro abierto: cada persona se apunta sola con apodo y contraseña, hasta completar las plazas.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { anon, client, denied, fails, id, invite, claim, ok, person, plan, root, row, single, userOf } from './util.mjs'

after(() => single(true))
const open = (p, on = true) => p.c.from('events').update({ open_signup: on }).eq('id', p.E).select()
const signUp = async (p, nickname, password = 'turron-2027', c) => {
  c ??= await anon()
  return {
    c,
    r: ok(
      await c.rpc('register_member', { p_event: p.E, p_nickname: nickname, p_password: password, p_device: 'Pruebas' }),
    ),
  }
}
// El freno cuenta fallos por usuario: cada prueba usa apodos propios para poder repetirse
const enter = async (user, secret, c) =>
  ok(await (c ?? (await anon())).rpc('recover_access', { p_username: user, p_code: secret, p_device: 'Otro móvil' }))
const nick = base => `${base} ${id().slice(0, 6)}`

test('con las inscripciones abiertas cualquiera se apunta y queda dentro como participante', async () => {
  const p = await plan('Tomás')
  ok(await open(p))
  const info = ok(await client().rpc('join_info', { p_event: p.E }))
  assert.deepEqual([info.event_id, info.name, info.places], [p.E, 'Nochevieja', 19])
  const name = nick('Andrés'),
    { c, r } = await signUp(p, `  ${name}  `)
  assert.equal(r.ok, true, r.error)
  const m = await row('members', r.member_id)
  assert.deepEqual([m.display_name, m.role, !!m.claimed_at], [name, 'member', true])
  assert.equal(ok(await c.from('members').select('id').eq('event_id', p.E)).length, 2, 've el plan')
  assert.equal(ok(await client().rpc('join_info', { p_event: p.E })).places, 18)
})

test('cerradas no admite a nadie, y solo quien organiza las abre o las cierra', async () => {
  const p = await plan()
  ok(await open(p, false))
  assert.equal(ok(await client().rpc('join_info', { p_event: p.E })), null)
  assert.equal((await signUp(p, nick('Intruso'))).r.ok, false)
  const andres = await person(p, 'Andrés')
  denied(
    await andres.c.from('events').update({ open_signup: true }).eq('id', p.E).select(),
    'un participante abre las inscripciones',
  )
})

test('un plan nuevo nace con las inscripciones abiertas', async () => {
  assert.equal((await row('events', (await plan()).E)).open_signup, true)
})

test('solo caben 20: ni una persona más, tampoco apuntándose a la vez', async () => {
  const p = await plan()
  ok(await open(p))
  for (let i = 0; i < 17; i++) assert.equal((await signUp(p, `Persona ${i}`)).r.ok, true)
  const rush = await Promise.all(Array.from({ length: 6 }, (_, i) => signUp(p, `Última ${i}`)))
  assert.equal(rush.filter(x => x.r.ok).length, 2)
  assert.match(rush.find(x => !x.r.ok).r.error, /20/)
  assert.equal(ok(await root.from('members').select('id').eq('event_id', p.E).is('deleted_at', null)).length, 20)
  assert.equal(ok(await client().rpc('join_info', { p_event: p.E })).places, 0)
})

test('apodo repetido, vacío o contraseña floja no ocupan plaza', async () => {
  const p = await plan()
  ok(await open(p))
  const name = nick('Sofía')
  await signUp(p, name)
  assert.match((await signUp(p, name.toUpperCase())).r.error, /apodo/i)
  assert.match((await signUp(p, '   ')).r.error, /apodo/i)
  for (const weak of ['', 'corta', '123456', 'nochevieja', 'Pepito Grillo', 'x'.repeat(80)])
    assert.match((await signUp(p, 'Pepito Grillo', weak)).r.error ?? 'aceptada', /contraseña/i, weak)
  assert.equal(ok(await client().rpc('join_info', { p_event: p.E })).places, 18)
})

test('un móvil que ya está dentro no ocupa una segunda plaza', async () => {
  const p = await plan()
  ok(await open(p))
  const { c } = await signUp(p, nick('Nico'))
  assert.match((await signUp(p, nick('Otra'), 'turron-2027', c)).r.error, /ya está dentro/i)
})

test('se vuelve a entrar con usuario y contraseña, que no se guarda en claro y frena los intentos', async () => {
  const p = await plan()
  ok(await open(p))
  const name = nick('Adrián'),
    { r } = await signUp(p, name, 'Mazapán-rico'),
    user = await userOf(r.member_id)
  assert.equal((await enter(user, 'mazapan-rico')).ok, false, 'distingue mayúsculas y acentos')
  const phone = await anon(),
    back = await enter(name.toUpperCase(), 'Mazapán-rico', phone)
  assert.deepEqual([back.ok, back.member_id], [true, r.member_id], 'vale el usuario o el apodo tal como se escribió')
  assert.ok((await phone.schema('private').from('passwords').select('*')).error, 'las huellas no son accesibles')
  const bad = await anon()
  for (let i = 0; i < 8; i++) await enter(user, 'mala-' + i, bad)
  assert.match((await enter(user, 'Mazapán-rico', bad)).error, /Demasiados intentos/)
})

test('quien entró por invitación pone su contraseña, y quien organiza también', async () => {
  const p = await plan('Jefa ' + id().slice(0, 6)),
    andres = await person(p, nick('Andrés'))
  assert.equal(ok(await andres.c.rpc('has_password', { p_event: p.E })), false)
  fails(await andres.c.rpc('set_password', { p_event: p.E, p_password: '123' }), /contraseña/i)
  ok(await andres.c.rpc('set_password', { p_event: p.E, p_password: 'uvas-y-cava' }))
  assert.equal(ok(await andres.c.rpc('has_password', { p_event: p.E })), true)
  assert.equal((await enter(await userOf(andres.m), 'uvas-y-cava')).ok, true)
  ok(await p.c.rpc('set_password', { p_event: p.E, p_password: 'jefa-2027!' }))
  assert.equal((await enter(await userOf(p.m), 'jefa-2027!')).member_id, p.m)
  fails(await (await anon()).rpc('set_password', { p_event: p.E, p_password: 'colarse-2027' }), /no permitido/)
})

test('el código de recuperación que ya existía sigue sirviendo hasta que se pone contraseña', async () => {
  const p = await plan('Jefa ' + id().slice(0, 6)),
    user = await userOf(p.m)
  const code = ok(await p.c.rpc('new_recovery_code', { p_event: p.E }))
  assert.equal((await enter(user, code.toLowerCase())).ok, true)
  ok(await p.c.rpc('set_password', { p_event: p.E, p_password: 'jefa-2027!' }))
  assert.equal((await enter(user, code)).ok, false)
})

test('olvido o expulsión: revocar anula la contraseña y una invitación nueva permite poner otra', async () => {
  const p = await plan()
  ok(await open(p))
  const { c, r } = await signUp(p, nick('Lola'), 'primera-clave'),
    user = await userOf(r.member_id)
  ok(await p.c.rpc('reset_member', { p_member: r.member_id }))
  denied(await c.from('members').select('id'))
  assert.equal((await enter(user, 'primera-clave')).ok, false)
  const code = await invite(p.c, r.member_id),
    again = await anon()
  assert.equal((await claim(again, code)).ok, true)
  ok(await again.rpc('set_password', { p_event: p.E, p_password: 'segunda-clave' }))
  assert.equal((await enter(user, 'segunda-clave')).member_id, r.member_id)
})

test('entrar solo comprueba la contraseña de ese usuario, no las de todas las cuentas', async () => {
  const p = await plan()
  ok(await open(p))
  const uno = await signUp(p, nick('Turrón'), 'mazapan-2027'),
    otro = await signUp(p, nick('Polvorón'), 'mazapan-2027')
  const sql = q =>
    execFileSync('docker', [
      'exec',
      'supabase_db_nochevieja-party-planner',
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      q,
    ])
  const ajena = `member_id = '${otro.r.member_id}'`
  // Un resumen imposible en otra cuenta: si se llega a calcular con él, la entrada falla
  sql(`update private.passwords set hash = '$2a$99$abcdefghijklmnopqrstuv' where ${ajena}`)
  try {
    assert.equal((await enter(await userOf(uno.r.member_id), 'mazapan-2027')).member_id, uno.r.member_id)
  } finally {
    sql(`delete from private.passwords where ${ajena}`)
  }
})
