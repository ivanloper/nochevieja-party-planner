'use client'
import { Heart } from 'lucide-react'
import { insert, update } from '@/lib/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { rows } from '@/lib/db'
import { usePlan } from './app'
import { RoundBtn } from './ui'
export function useFavs() {
  const { eventId, me } = usePlan()
  return (
    useLiveQuery(
      () =>
        rows('favorites')
          .where('event_id')
          .equals(eventId)
          .filter(f => f.member_id === me.id)
          .toArray(),
      [eventId, me.id],
    ) ?? []
  )
}
export function Fav({ kind, id, name }: { kind: string; id: string; name: string }) {
  const { eventId, me, toast } = usePlan(),
    f = useFavs().find(x => x.kind === kind && x.ref === id),
    on = !!f && !f.deleted_at
  return (
    <RoundBtn
      label={on ? 'Quitar de favoritos' : 'Guardar en favoritos'}
      aria-pressed={on}
      onClick={() => {
        if (f) void update('favorites', f.id, { deleted_at: on ? new Date().toISOString() : null })
        else void insert('favorites', { id: crypto.randomUUID(), event_id: eventId, member_id: me.id, kind, ref: id })
        if (!on) toast(`«${name}» en tus favoritos`)
      }}
    >
      <Heart size={20} className={on ? 'hecho fill-granate text-granate' : ''} />
    </RoundBtn>
  )
}
