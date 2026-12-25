'use client'
import { Note } from './ui'
import type { Member } from '@/lib/types'

export type Report = {
  failed: { member_id: string; attempts: number }[]
  unfinished: number
  used_without_session: string[]
  push_members: string[]
}
export type Access = { invites: Record<string, string>; revoked: string[]; report: Report | null; elsewhere: boolean }
const expired = (a: Access, id: string) => !!a.invites[id] && new Date(a.invites[id]).getTime() < Date.now()
/** El alta es una sola operación: no existen estados a medias entre «invitada» y «registrada». */
export function stateOf(m: Member, a: Access): string {
  if (m.role === 'owner') return 'Organizas tú'
  if (m.claimed_at)
    return m.last_seen_at && Date.now() - new Date(m.last_seen_at).getTime() < 7 * 864e5 ? 'Activo' : 'Registrado'
  if (a.invites[m.id]) return expired(a, m.id) ? 'Invitación caducada' : 'Invitación enviada'
  return a.revoked.includes(m.id) ? 'Acceso revocado' : 'Sin invitar'
}
const troubled = (m: Member, a: Access) =>
  expired(a, m.id) ||
  !!a.report?.failed.some(f => f.member_id === m.id) ||
  !!a.report?.used_without_session.includes(m.id)
export const STATE_FILTERS: [string, string, (state: string, m: Member, a: Access, active: boolean) => boolean][] = [
  ['todos', 'Todos', () => true],
  ['sin-invitar', 'Sin invitar', s => s === 'Sin invitar' || s === 'Acceso revocado'],
  ['invitados', 'Invitados', s => s.startsWith('Invitación')],
  ['registrados', 'Registrados', (_, m) => !!m.claimed_at || m.role === 'owner'],
  ['activos', 'Activos', s => s === 'Activo' || s === 'Organizas tú'],
  ['sin-actividad', 'Sin actividad', (_, m, __, active) => (!!m.claimed_at || m.role === 'owner') && !active],
  ['problemas', 'Con problemas', (_, m, a) => troubled(m, a)],
]
export function Incidents({ members, access }: { members: Member[]; access: Access }) {
  const name = (id: string) => members.find(m => m.id === id)?.display_name ?? 'Alguien',
    r = access.report
  const twice = [
    ...new Set(
      members.map(m => m.display_name.trim().toLocaleLowerCase('es')).filter((n, i, all) => all.indexOf(n) !== i),
    ),
  ]
  const list = [
    ...(r?.failed ?? []).map(
      f =>
        `${name(f.member_id)}: ${f.attempts} ${f.attempts === 1 ? 'intento fallido' : 'intentos fallidos'} de entrar en las últimas 24 horas. Si no recuerda la contraseña, revoca su acceso y crea una invitación nueva.`,
    ),
    ...(r?.used_without_session ?? []).map(
      id => `${name(id)} usó su invitación pero no tiene ningún móvil dentro. Crea otra invitación.`,
    ),
    ...members
      .filter(m => !m.claimed_at && expired(access, m.id))
      .map(m => `La invitación de ${m.display_name} ha caducado.`),
    ...twice.map(n => `Hay dos personas llamadas «${n}».`),
    ...(r?.unfinished
      ? [
          `${r.unfinished} ${r.unfinished === 1 ? 'dispositivo abrió' : 'dispositivos abrieron'} el acceso esta semana y no ${r.unfinished === 1 ? 'terminó' : 'terminaron'} de entrar.`,
        ]
      : []),
  ]
  return (
    <section className="mt-4 space-y-2 px-5 lg:px-0" aria-label="Incidencias de acceso">
      {access.elsewhere && (
        <div role="alert">
          <Note tone="red">
            <b>Ojo: estás en un plan distinto del que admite inscripciones.</b> Quien use el enlace entra en otro y no
            lo verás aquí.
          </Note>
        </div>
      )}
      <h2 className="font-bold">Incidencias de acceso</h2>
      {list.length ? (
        <ul className="tarjeta divide-y divide-borde/70 text-[14px]">
          {list.map(t => (
            <li key={t} className="px-3.5 py-2.5">
              {t}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-gris">Ninguna ahora mismo.</p>
      )}
    </section>
  )
}
