'use client'
import { useEffect, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { rows } from '@/lib/db'
import { usePlan, useRows, useShared } from './app'

/** Aviso discreto, solo cuando otra persona toca algo que te afecta. */
export function Notices() {
  const { me, eventId, nameOf, toast } = usePlan(),
    items = useRows('items'),
    coverage = useRows('entry_coverage'),
    { responses, purchaseMembers } = useShared()
  const gone = useLiveQuery(
    () =>
      rows('items')
        .where('event_id')
        .equals(eventId)
        .filter(i => !!i.deleted_at)
        .toArray(),
    [eventId],
  )
  const buyers = useRef(new Map<string, string | null>()),
    seen = useRef(new Set<string>()),
    recent = (at?: string) => Date.now() - new Date(at ?? 0).getTime() < 120_000
  useEffect(() => {
    for (const i of items) {
      const before = buyers.current.get(i.id)
      if (
        i.owner_id === me.id &&
        before !== undefined &&
        i.assigned_to &&
        i.assigned_to !== before &&
        i.assigned_to !== me.id
      )
        toast(`${nameOf(i.assigned_to)} se encarga de ${i.name}`)
      buyers.current.set(i.id, i.assigned_to)
    }
  }, [items, me.id, nameOf, toast])
  useEffect(() => {
    for (const c of coverage) {
      if (seen.current.has(c.id)) continue
      const supply = items.find(i => i.id === c.supply_id)
      if (!supply) continue
      seen.current.add(c.id)
      if (recent(c.created_at) && supply.owner_id === me.id && c.confirmed_by !== me.id)
        toast(`${nameOf(c.confirmed_by)} cuenta con tu ${supply.name}`)
    }
  }, [coverage, items, me.id, nameOf, toast])
  useEffect(() => {
    for (const p of purchaseMembers) {
      if (p.member_id !== me.id || seen.current.has(p.id)) continue
      const item = items.find(i => i.id === p.item_id)
      if (!item) continue
      seen.current.add(p.id)
      if (p.status === 'invitado' && recent(p.created_at))
        toast(`${nameOf(item.owner_id)} te invita a la compra de ${item.name}`)
    }
  }, [purchaseMembers, items, me.id, nameOf, toast])
  useEffect(() => {
    for (const i of gone ?? []) {
      if (seen.current.has(i.id) || i.owner_id === me.id || !recent(i.deleted_at!)) continue
      const mine =
        responses.some(r => r.item_id === i.id && r.member_id === me.id && r.response === 'quiero') ||
        purchaseMembers.some(p => p.item_id === i.id && p.member_id === me.id && p.status !== 'no_participa')
      if (mine) {
        seen.current.add(i.id)
        toast(`${nameOf(i.deleted_by ?? i.owner_id)} ha retirado ${i.name}`)
      }
    }
  }, [gone, responses, purchaseMembers, me.id, nameOf, toast])
  return null
}
