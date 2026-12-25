import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'

describe('actualización desde la versión anterior', () => {
  it('convierte lo guardado y también lo que quedaba sin enviar', async () => {
    const old = new Dexie('nochevieja')
    old
      .version(2)
      .stores({ outbox: '++seq, row, event_id', meta: 'key', blobs: 'path, event_id', items: 'id, event_id' })
    await old
      .table('items')
      .put({ id: 'a', event_id: 'e', entry_type: 'want', status: 'no_disponible', assigned_to: null })
    await old.table('outbox').bulkAdd([
      {
        kind: 'insert',
        table: 'items',
        row: 'a',
        event_id: 'e',
        data: { id: 'a', entry_type: 'want', status: 'pendiente' },
      },
      { kind: 'update', table: 'items', row: 'a', event_id: 'e', data: { status: 'cancelado', name: 'Hielo' } },
      { kind: 'update', table: 'items', row: 'a', event_id: 'e', data: { status: 'no_disponible' } },
    ])
    old.close()
    const { db } = await import('@/lib/db')
    expect(await db.table('items').get('a')).toMatchObject({
      entry_type: 'product',
      status: 'pendiente',
      description: '',
    })
    expect((await db.outbox.orderBy('seq').toArray()).map(o => o.data)).toEqual([
      { id: 'a', entry_type: 'product', status: 'pendiente' },
      { name: 'Hielo' },
    ])
    db.close()
  })
})
