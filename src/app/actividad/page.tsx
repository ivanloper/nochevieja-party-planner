'use client'
import { useCallback, useEffect, useState } from 'react'
import { usePlan, useRows } from '@/components/app'
import { Avatar, Btn, Empty, Header, Icon3D } from '@/components/ui'
import { friendly } from '@/lib/plan'
import { supabase } from '@/lib/supabase'
import { ago, fmtShort, fmtTime } from '@/lib/time'
import type { Audit } from '@/lib/types'

const FIELD: Record<string, string> = {
  name: 'nombre',
  username: 'usuario',
  display_name: 'apodo',
  quantity: 'cantidad',
  unit: 'unidad',
  status: 'estado',
  response: 'respuesta',
  assigned_to: 'quién compra',
  completed: 'hecho',
  deleted_at: 'borrado',
  owner_id: 'de quién es',
  brand: 'marca',
  alternatives: 'marcas que valen',
  description: 'descripción',
  bought_quantity: 'comprado',
  bought_brand: 'marca comprada',
  price: 'precio',
  paid_by: 'quién paga',
  delivered_at: 'entrega',
  surplus: 'excedente',
  notes: 'notas',
  shareable: 'compartible',
  priority: 'prioridad',
  category: 'categoría',
  icon: 'icono',
  list_id: 'lista',
  receipt_id: 'ticket',
  avatar: 'personaje',
  role: 'rol',
}
const WHAT: Record<string, string> = {
  items: '',
  members: 'el participante ',
  responses: 'la respuesta a ',
  purchase_members: 'la participación en ',
  purchases: 'la compra de ',
  lists: 'la lista ',
  receipts: 'el ticket ',
  recipes: 'la receta ',
  photos: 'la foto ',
  polls: 'la votación ',
  compliments: 'el mensaje ',
}
const HIDDEN = ['completed_at', 'completed_by', 'deleted_by', 'updated_at', 'version', 'claimed_at', 'last_seen_at']

export default function History() {
  const { me, eventId, everyone, nameOf, session, toast } = usePlan(),
    activity = useRows('activity').sort((a, b) => b.created_at.localeCompare(a.created_at))
  const [audit, setAudit] = useState<Audit[]>([]),
    [noting, setNoting] = useState(''),
    [reason, setReason] = useState('')
  const owner = me.role === 'owner'
  // Solo llega lo que la base de datos deja ver: quien organiza, todo; el resto, lo suyo
  const load = useCallback(() => {
    if (supabase && session)
      void supabase
        .from('entry_audit')
        .select('*')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false })
        .limit(60)
        .then(r => setAudit((r.data ?? []) as Audit[]))
  }, [eventId, session])
  useEffect(() => {
    load()
  }, [load])
  const annotate = async (id: string) => {
    const { error } = await supabase!.rpc('annotate_audit', { p_id: id, p_reason: reason.trim() })
    if (error) toast(friendly(error.message), { bad: true })
    else {
      setNoting('')
      setReason('')
      load()
      toast('Motivo guardado')
    }
  }
  const value = (v: unknown) =>
    v == null || v === ''
      ? '—'
      : typeof v === 'boolean'
        ? v
          ? 'sí'
          : 'no'
        : typeof v === 'string' && everyone.some(m => m.id === v)
          ? nameOf(v)
          : String(v)
  return (
    <>
      <Header back title="Actividad" sub="Lo que ha ido pasando en el plan." />
      {activity.length ? (
        <ul className="tarjeta mx-5 mt-5 divide-y divide-borde/70 px-4 lg:mx-0">
          {activity.map(a => (
            <li key={a.id} className="flex items-center gap-3 py-3">
              <Avatar a={everyone.find(m => m.id === a.member_id)?.avatar} size={36} />
              <p className="flex-1 text-[14px] leading-snug">
                <b>{nameOf(a.member_id)}</b> {a.verb} <b>{a.subject}</b>
                <span className="block text-[13px] text-gris">{ago(a.created_at)}</span>
              </p>
              <Icon3D e={a.icon} size={28} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6">
          <Empty e="🕰️" title="Todavía no hay movimientos" />
        </div>
      )}
      {audit.length > 0 && (
        <section className="mt-7 px-5 lg:px-0" aria-label="Registro de cambios">
          <h2 className="mb-1 font-bold">Cambios hechos por otras personas</h2>
          <p className="mb-2 text-sm text-gris">
            {owner
              ? 'Cada cambio sobre algo ajeno queda registrado. Puedes añadir el motivo.'
              : 'Lo que otras personas han tocado de lo tuyo.'}
          </p>
          <ul className="tarjeta divide-y divide-borde/70 px-4">
            {audit.map(a => (
              <li key={a.id} data-testid="auditoria" className="py-3 text-[14px]">
                <b>{nameOf(a.actor_id)}</b> ha {a.action} {WHAT[a.entity] ?? ''}
                <b>{a.subject}</b>
                {a.owner_id && a.owner_id !== a.actor_id && (
                  <span className="text-gris"> (de {nameOf(a.owner_id)})</span>
                )}
                <span className="block text-[13px] text-gris">
                  {fmtShort(a.created_at)}, {fmtTime(a.created_at)}
                </span>
                <ul className="text-[13px] text-gris">
                  {Object.keys(a.changes)
                    .filter(k => !HIDDEN.includes(k))
                    .map(k => (
                      <li key={k}>
                        {FIELD[k] ?? k}: {value(a.previous[k])} → {value(a.changes[k])}
                      </li>
                    ))}
                </ul>
                {a.reason && <p className="text-[13px]">Motivo: {a.reason}</p>}
                {owner &&
                  (noting === a.id ? (
                    <form
                      className="mt-2 flex gap-2"
                      onSubmit={e => {
                        e.preventDefault()
                        void annotate(a.id)
                      }}
                    >
                      <input
                        autoFocus
                        className="campo flex-1"
                        aria-label="Motivo"
                        maxLength={300}
                        value={reason}
                        onChange={e => setReason(e.target.value)}
                      />
                      <Btn type="submit">Guardar</Btn>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="min-h-11 text-[13px] font-semibold text-granate"
                      onClick={() => {
                        setNoting(a.id)
                        setReason(a.reason)
                      }}
                    >
                      {a.reason ? 'Cambiar motivo' : 'Añadir motivo'}
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
