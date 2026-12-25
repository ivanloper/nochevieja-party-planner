'use client'
import { useCallback, useEffect, useState } from 'react'
import { Pencil, QrCode, Share2, ShieldOff, UserMinus, UserPlus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { friendly, joinInfo, MAX_MEMBERS } from '@/lib/plan'
import { update } from '@/lib/db'
import { applyServer, sync } from '@/lib/sync'
import { AVATARS } from '@/lib/icons'
import { ago } from '@/lib/time'
import { usePlan, useRows, useShared } from '@/components/app'
import { Incidents, stateOf, STATE_FILTERS, type Access } from '@/components/access-admin'
import { Connect, InviteSheet } from '@/components/invite'
import { AvatarPicker } from '@/components/profile'
import { Sessions } from '@/components/security'
import { Avatar, Btn, Field, Header, Note, RoundBtn, Sheet, Stats, Toggle } from '@/components/ui'
import type { Member } from '@/lib/types'

export default function Organize() {
  const { eventId, event, me, members, everyone, session, toast } = usePlan()
  const [invite, setInvite] = useState<Member | null>(null),
    [edit, setEdit] = useState<Member | null>(null),
    [adding, setAdding] = useState(false)
  const [access, setAccess] = useState<Access>({ invites: {}, revoked: [], report: null, elsewhere: false }),
    [filter, setFilter] = useState('todos')
  const items = useRows('items'),
    lists = useRows('lists'),
    { purchaseMembers } = useShared()
  const cap = event.max_members ?? MAX_MEMBERS,
    free = Math.max(0, cap - members.length)
  const inside = members.filter(m => m.claimed_at),
    removed = everyone.filter(m => m.deleted_at)
  const load = useCallback(async () => {
    if (!supabase || !session || me.role !== 'owner') return
    await sync()
    const [inv, ses, report, open] = await Promise.all([
      supabase
        .from('invitations')
        .select('member_id,expires_at')
        .eq('event_id', eventId)
        .is('used_at', null)
        .is('revoked_at', null),
      supabase.from('participant_sessions').select('member_id,revoked_at').eq('event_id', eventId),
      supabase.rpc('access_report', { p_event: eventId }),
      joinInfo().catch(() => null),
    ])
    setAccess({
      invites: Object.fromEntries((inv.data ?? []).map(i => [i.member_id as string, i.expires_at as string])),
      revoked: (ses.data ?? []).filter(s => s.revoked_at).map(s => s.member_id as string),
      report: report.data ?? null,
      elsewhere: !!open && open.event_id !== eventId,
    })
  }, [eventId, session, me.role])
  useEffect(() => {
    void load()
  }, [load])
  const change = async (id: string, patch: Partial<Member>, done: string) => {
    const { data, error } = await supabase!.from('members').update(patch).eq('id', id).select()
    if (error || !data?.length) {
      toast(friendly(error?.message ?? 'No se ha podido cambiar'), { bad: true })
      return false
    }
    await applyServer('members', data)
    toast(done)
    return true
  }
  const share = async () => {
    const url = location.origin,
      text = `Apúntate a «${event.name}»: entra, pon tu nombre y una contraseña.`
    if (navigator.share) await navigator.share({ title: event.name, text, url }).catch(() => {})
    else {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      toast('Enlace copiado')
    }
  }
  const facts = (m: Member) =>
    [
      [items.filter(i => i.created_by === m.id && i.entry_type === 'product').length, 'producto', 'productos'],
      [lists.filter(l => l.created_by === m.id).length, 'lista', 'listas'],
      [
        purchaseMembers.filter(p => p.member_id === m.id && p.status === 'confirmado').length,
        'compra común',
        'compras comunes',
      ],
      [items.filter(i => i.owner_id === m.id && i.entry_type === 'bring').length, 'aportación', 'aportaciones'],
    ] as const
  const active = (m: Member) => facts(m).some(f => f[0] > 0)
  const shown = members.filter(m =>
    (STATE_FILTERS.find(f => f[0] === filter) ?? STATE_FILTERS[0])[2](stateOf(m, access), m, access, active(m)),
  )
  if (me.role !== 'owner')
    return (
      <>
        <Header back title="Organizar" />
        <div className="mt-5 px-5 lg:px-0">
          <Note>
            Esta pantalla es de quien organiza:{' '}
            {members.find(m => m.role === 'owner')?.display_name ?? 'pregunta en el grupo'}.
          </Note>
        </div>
      </>
    )
  return (
    <>
      <Header back title="Organizar participantes" sub={`${members.length} de ${cap} plazas`} />
      {!session ? (
        <div className="mt-5 px-5 lg:px-0">
          <p className="mb-4 text-gris">
            Este plan está solo en este móvil. Conéctalo para que los demás puedan entrar.
          </p>
          <Connect />
        </div>
      ) : (
        <>
          <div className="mt-5 px-5 lg:px-0">
            <div className="tarjeta p-4">
              <Stats
                items={[
                  { icon: <b className="text-2xl">{members.length}</b>, text: 'configurados' },
                  { icon: <b className="text-2xl">{inside.length}</b>, text: 'han entrado' },
                  { icon: <b className="text-2xl">{members.length - inside.length}</b>, text: 'sin entrar' },
                ]}
              />
            </div>
            <Btn full className="mt-4 min-h-14" disabled={!free} onClick={() => setAdding(true)}>
              <UserPlus size={20} />
              {free ? `Añadir participantes (${free} libres)` : 'Las plazas están completas'}
            </Btn>
          </div>
          <div className="mx-5 mt-4 lg:mx-0">
            <div className="tarjeta px-4 py-2">
              <Toggle
                on={event.open_signup !== false}
                onChange={v => void update('events', eventId, { open_signup: v })}
                label="Admitir nuevas inscripciones"
                hint="Quien tenga el enlace puede apuntarse mientras queden plazas."
              />
              {event.open_signup !== false && (
                <Btn kind="soft" full className="mb-2" onClick={() => void share()}>
                  <Share2 size={18} />
                  Compartir el enlace para apuntarse
                </Btn>
              )}
            </div>
          </div>
          <Incidents members={members} access={access} />
          <div
            className="sin-barra mt-4 flex gap-2 overflow-x-auto px-5 lg:px-0"
            role="group"
            aria-label="Filtrar participantes"
          >
            {STATE_FILTERS.map(([k, t]) => (
              <button
                key={k}
                type="button"
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
                className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${filter === k ? 'bg-granate text-white' : 'bg-arena'}`}
              >
                {t}
              </button>
            ))}
          </div>
          {!shown.length && <p className="py-6 text-center text-gris">Nadie encaja con este filtro.</p>}
          <ul className="tarjeta mx-5 mt-4 divide-y divide-borde/70 lg:mx-0">
            {shown.map(m => (
              <li key={m.id} data-testid="participante" className="flex items-center gap-3 px-3.5 py-2.5">
                <Avatar a={m.avatar} size={46} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate">
                    {m.display_name}
                    {m.id === me.id && ' (tú)'}
                  </b>
                  <span className="block truncate text-[13px] text-gris">
                    <span data-testid="usuario">@{m.username ?? '…'}</span> ·{' '}
                    {m.role === 'owner' ? 'Superadministrador' : 'Participante'}
                  </span>
                  <span
                    className={`block text-[13px] ${m.claimed_at || m.role === 'owner' ? 'font-semibold text-pino' : 'text-gris'}`}
                  >
                    {stateOf(m, access)}
                    {m.claimed_at && m.last_seen_at && m.id !== me.id ? ` · visto ${ago(m.last_seen_at)}` : ''}
                  </span>
                  <span className="block text-[12.5px] leading-snug text-gris">
                    {facts(m)
                      .filter(f => f[0] > 0)
                      .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`)
                      .join(' · ') || 'Sin actividad'}
                    {access.report?.push_members.includes(m.id) ? ' · notificaciones activas' : ''}
                  </span>
                </span>
                <RoundBtn label={'Invitación de ' + m.display_name} onClick={() => setInvite(m)}>
                  <QrCode size={19} />
                </RoundBtn>
                <RoundBtn label={'Editar a ' + m.display_name} onClick={() => setEdit(m)}>
                  <Pencil size={18} />
                </RoundBtn>
              </li>
            ))}
          </ul>
          {removed.length > 0 && (
            <section className="mt-6 px-5 lg:px-0">
              <h2 className="mb-2 font-bold">Fuera del plan</h2>
              <ul className="tarjeta divide-y divide-borde/70">
                {removed.map(m => (
                  <li key={m.id} className="flex min-h-14 items-center gap-3 px-3.5">
                    <Avatar a={m.avatar} size={36} />
                    <span className="flex-1">{m.display_name}</span>
                    <button
                      type="button"
                      disabled={!free}
                      className="min-h-11 text-sm font-semibold text-granate disabled:opacity-40"
                      onClick={() =>
                        void change(m.id, { deleted_at: null }, `${m.display_name} vuelve a estar en el plan`)
                      }
                    >
                      Volver a incluir
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <AddSheet open={adding} onClose={() => setAdding(false)} free={free} />
      <EditSheet member={edit} onClose={() => setEdit(null)} change={change} reload={load} />
      <InviteSheet member={invite} onClose={() => setInvite(null)} onChange={() => void load()} />
    </>
  )
}

function AddSheet({ open, onClose, free }: { open: boolean; onClose: () => void; free: number }) {
  const { eventId, everyone, toast } = usePlan()
  const [text, setText] = useState(''),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setText('')
      setErr('')
    }
  }, [open])
  const names = text
    .split(/[\n,]/)
    .map(n => n.trim().replace(/\s+/g, ' ').slice(0, 40))
    .filter(Boolean)
  const save = async () => {
    setBusy(true)
    setErr('')
    try {
      await sync()
      const used = new Set(everyone.map(m => m.avatar)),
        avatars = AVATARS.filter(a => !used.has(a))
      const { data, error } = await supabase!
        .from('members')
        .insert(
          names.map((display_name, i) => ({
            id: crypto.randomUUID(),
            event_id: eventId,
            display_name,
            avatar: avatars[i] ?? AVATARS[i % AVATARS.length],
          })),
        )
        .select()
      if (error) throw error
      await applyServer('members', data!)
      toast(data!.length === 1 ? 'Añadido al plan' : `${data!.length} personas añadidas`)
      onClose()
    } catch (e) {
      setErr(friendly((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Añadir participantes"
      footer={
        <Btn full disabled={busy || !names.length || names.length > free} onClick={() => void save()}>
          {busy ? 'Añadiendo…' : names.length > 1 ? `Añadir ${names.length} personas` : 'Añadir'}
        </Btn>
      }
    >
      <Field
        label="Apodos, uno por línea"
        hint={`Quedan ${free} plazas. No puede haber dos iguales. El usuario de cada uno se crea a partir del apodo y lo puedes corregir después.`}
      >
        <textarea
          className="campo"
          rows={8}
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={'José\nMaría\nSebas'}
        />
      </Field>
      {names.length > free && (
        <div className="mt-3">
          <Note tone="red">
            Has escrito {names.length} y solo quedan {free} plazas.
          </Note>
        </div>
      )}
      {err && (
        <div role="alert" className="mt-3">
          <Note tone="red">{err}</Note>
        </div>
      )}
    </Sheet>
  )
}

function EditSheet({
  member,
  onClose,
  change,
  reload,
}: {
  member: Member | null
  onClose: () => void
  change: (id: string, p: Partial<Member>, done: string) => Promise<boolean>
  reload: () => Promise<void>
}) {
  const { toast, me } = usePlan()
  const [name, setName] = useState(''),
    [avatar, setAvatar] = useState(''),
    [sure, setSure] = useState<'' | 'revocar' | 'quitar'>('')
  const [user, setUser] = useState(''),
    [reason, setReason] = useState(''),
    [confirm, setConfirm] = useState(false)
  useEffect(() => {
    if (member) {
      setName(member.display_name)
      setAvatar(member.avatar)
      setSure('')
      setUser(member.username ?? '')
      setReason('')
      setConfirm(false)
    }
  }, [member?.id]) // eslint-disable-line
  if (!member) return null
  const self = member.id === me.id
  const revoke = async () => {
    const { error } = await supabase!.rpc('reset_member', { p_member: member.id })
    if (error) {
      toast(friendly(error.message), { bad: true })
      return
    }
    await sync()
    await reload()
    toast(`${member.display_name} ya no tiene acceso. Puedes crearle otra invitación`)
    onClose()
  }
  const changed = !!user.trim() && user.trim().toLowerCase() !== member.username
  const rename = async () => {
    const { error } = await supabase!.rpc('rename_user', {
      p_member: member.id,
      p_username: user.trim(),
      p_reason: reason.trim(),
    })
    if (error) {
      toast(friendly(error.message), { bad: true })
      return
    }
    await sync()
    toast('Usuario cambiado. Avísale: lo necesita para volver a entrar')
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={'Editar a ' + member.display_name}
      footer={
        <Btn
          full
          disabled={!name.trim()}
          onClick={async () => {
            if (await change(member.id, { display_name: name.trim(), avatar }, 'Cambios guardados')) onClose()
          }}
        >
          Guardar
        </Btn>
      }
    >
      <div className="space-y-5">
        <Field label="Apodo">
          <input className="campo" value={name} maxLength={40} onChange={e => setName(e.target.value)} />
        </Field>
        <AvatarPicker value={avatar} onChange={setAvatar} />
        <div className="space-y-3 border-t border-borde pt-4">
          <Field label="Usuario" hint="Identificador permanente para entrar. Solo lo cambias tú y queda registrado.">
            <input
              className="campo"
              value={user}
              maxLength={30}
              autoCapitalize="none"
              spellCheck={false}
              onChange={e => {
                setUser(e.target.value)
                setConfirm(false)
              }}
            />
          </Field>
          {changed && (
            <>
              <Field label="Motivo (opcional)">
                <input className="campo" value={reason} maxLength={300} onChange={e => setReason(e.target.value)} />
              </Field>
              {confirm ? (
                <Btn full onClick={() => void rename()}>
                  Sí, cambiar a @{user.trim().toLowerCase()}
                </Btn>
              ) : (
                <Btn kind="soft" full onClick={() => setConfirm(true)}>
                  Cambiar usuario
                </Btn>
              )}
            </>
          )}
        </div>
        <div className="space-y-2 border-t border-borde pt-4">
          <h3 className="text-sm font-semibold">Sesiones abiertas</h3>
          <Sessions memberId={member.id} />
        </div>
        {!self && (
          <div className="space-y-2 border-t border-borde pt-4">
            {sure === 'revocar' ? (
              <Btn full onClick={() => void revoke()}>
                Sí, revocar su acceso
              </Btn>
            ) : (
              <Btn kind="soft" full onClick={() => setSure('revocar')}>
                <ShieldOff size={18} />
                Revocar acceso o sustituir
              </Btn>
            )}
            <p className="text-[13px] text-gris">
              Su móvil deja de entrar, pero lo que ha aportado se conserva. Para pasar la plaza a otra persona, cambia
              el apodo y el usuario y crea una invitación nueva.
            </p>
            {sure === 'quitar' ? (
              <Btn
                full
                onClick={async () => {
                  if (
                    await change(
                      member.id,
                      { deleted_at: new Date().toISOString() },
                      `${member.display_name} ya no está en el plan`,
                    )
                  )
                    onClose()
                }}
              >
                Sí, quitar del plan
              </Btn>
            ) : (
              <Btn kind="ghost" full onClick={() => setSure('quitar')}>
                <UserMinus size={18} />
                Quitar del plan
              </Btn>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}
