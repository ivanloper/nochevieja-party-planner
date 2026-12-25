// Nada atado a un año ni a un sitio: la fecha, la zona horaria y las plazas las trae cada plan
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { anon, id, ok, row, single } from './util.mjs'

const party = async event => {
  await single(false)
  const c = await anon(),
    E = id()
  ok(
    await c.rpc('create_event', {
      p_event: { id: E, name: 'Fin de año', ...event },
      p_member: { id: id(), display_name: 'Organizadora' },
    }),
  )
  return row('events', E)
}
const sql = q =>
  execFileSync(
    'docker',
    ['exec', 'supabase_db_nochevieja-party-planner', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q],
    { encoding: 'utf8' },
  ).trim()

test('cada plan guarda su fecha, su zona horaria y sus plazas', async () => {
  const e = await party({ event_date: '2031-01-01T06:00:00Z', timezone: 'America/Mexico_City', max_members: 7 })
  assert.deepEqual(
    [Date.parse(e.event_date), e.timezone, e.max_members],
    [Date.parse('2031-01-01T06:00:00Z'), 'America/Mexico_City', 7],
  )
})

test('sin fecha, vale la próxima medianoche de fin de año', async () => {
  const e = await party({}),
    at = Date.parse(e.event_date)
  assert.ok(at > Date.now() && at - Date.now() < 367 * 864e5)
})

test('el aviso de medianoche toca diez minutos antes, y solo entonces', async () => {
  await party({ event_date: '2041-01-01T06:00:00Z', timezone: 'America/Mexico_City' })
  const due = at => sql(`select private.midnight_due('${at}')`)
  assert.equal(due('2041-01-01T05:50:20Z'), '2040')
  assert.equal(due('2041-01-01T05:49:20Z'), '')
  assert.equal(due('2041-01-01T05:51:20Z'), '')
})
