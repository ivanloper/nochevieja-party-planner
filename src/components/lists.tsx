'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { CATEGORIES, category } from '@/lib/icons'
import { insert, update } from '@/lib/db'
import type { Item, List } from '@/lib/types'
import { usePlan, useRows } from './app'
import { IconPicker, progress } from './items'
import { Btn, Field, Icon3D, Photo, Progress, Sheet } from './ui'
const PIC: Record<string, string> = {
  comida: 'picoteo',
  bebidas: 'brindis',
  ropa: 'terciopelo',
  decoracion: 'mesa',
  fiesta: 'disco',
  musica: 'disco',
  apartamento: 'salon',
  viaje: 'salon',
  neceser: 'tacones',
  otros: 'compra',
}
export const listPhoto = (l: List) => (l.category === 'bebidas' ? 'uvas' : (PIC[l.category] ?? 'compra'))
export function ListCard({ list, items, onAdd }: { list: List; items: Item[]; onAdd: () => void }) {
  const { done, total } = progress(items)
  return (
    <article className="tarjeta relative w-[212px] shrink-0 snap-start p-2">
      <Link href={`/listas/ver/?id=${list.id}`} className="block rounded-[18px]">
        <div className="relative">
          <Photo k={listPhoto(list)} className="h-32 w-full rounded-[16px]" />
          <span className="absolute -bottom-4 left-2.5 grid size-12 place-items-center rounded-2xl bg-white shadow-suave">
            <Icon3D e={list.icon} size={34} />
          </span>
        </div>
        <div className="px-2 pt-6 pb-1.5">
          <h3 className="truncate text-[16px] font-bold">{list.name}</h3>
          <p className="mt-0.5 mb-2.5 text-[13px] text-gris">{total ? `${done} de ${total} listos` : 'Lista vacía'}</p>
          <div className="pr-14">
            <Progress v={total ? done / total : 0} label={`Progreso de ${list.name}`} />
          </div>
          <p className="mt-2 text-[13px] font-semibold text-pino">
            {total - done === 0 ? (total ? 'Todo listo' : 'Añade lo primero') : `Faltan ${total - done}`}
          </p>
        </div>
      </Link>
      <button
        type="button"
        aria-label={`Añadir a ${list.name}`}
        onClick={onAdd}
        className="pulsar absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-granate text-white shadow-boton"
      >
        <Plus size={20} strokeWidth={2.6} />
      </button>
    </article>
  )
}
export function ListSheet({
  open,
  onClose,
  list,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  list?: List | null
  onCreated?: (l: List) => void
}) {
  const { eventId, me } = usePlan(),
    lists = useRows('lists')
  const [f, setF] = useState({ name: '', description: '', category: 'comida', icon: '' }),
    [pick, setPick] = useState(false)
  useEffect(() => {
    if (open) {
      setPick(false)
      setF(
        list
          ? { name: list.name, description: list.description, category: list.category, icon: list.icon }
          : { name: '', description: '', category: 'comida', icon: '' },
      )
    }
  }, [open, list])
  const icon = f.icon || category(f.category).icon
  const save = async () => {
    const v = { name: f.name.trim(), description: f.description.trim(), category: f.category, icon }
    if (!v.name) return
    if (list) await update('lists', list.id, v)
    else {
      const l: List = {
        id: crypto.randomUUID(),
        event_id: eventId,
        created_by: me.id,
        sort_order: Math.max(-1, ...lists.map(x => x.sort_order)) + 1,
        archived_at: null,
        ...v,
      }
      await insert('lists', l)
      onCreated?.(l)
    }
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={list ? 'Editar lista' : 'Nueva lista'}
      footer={
        <Btn full disabled={!f.name.trim()} onClick={() => void save()}>
          {list ? 'Guardar cambios' : 'Crear lista'}
        </Btn>
      }
    >
      <form
        className="space-y-5"
        onSubmit={e => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="flex gap-3">
          <button
            type="button"
            aria-label="Cambiar icono"
            onClick={() => setPick(!pick)}
            className="pulsar grid size-[58px] shrink-0 place-items-center rounded-2xl bg-white shadow-suave"
          >
            <Icon3D e={icon} size={40} />
          </button>
          <input
            autoFocus
            aria-label="Nombre de la lista"
            className="campo text-lg font-semibold"
            maxLength={80}
            placeholder="Nombre de la lista"
            value={f.name}
            onChange={e => setF({ ...f, name: e.target.value })}
          />
        </div>
        {pick && (
          <IconPicker
            value={icon}
            onPick={e => {
              setF({ ...f, icon: e })
              setPick(false)
            }}
          />
        )}
        <Field label="Descripción (opcional)">
          <textarea
            className="campo"
            rows={2}
            maxLength={500}
            value={f.description}
            onChange={e => setF({ ...f, description: e.target.value })}
          />
        </Field>
        <div>
          <span className="mb-2 block text-sm font-semibold">Categoría</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(c => (
              <button
                key={c.key}
                type="button"
                aria-pressed={f.category === c.key}
                onClick={() => setF({ ...f, category: c.key })}
                className={`flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm font-semibold ${f.category === c.key ? 'bg-granate text-white' : 'bg-white shadow-suave'}`}
              >
                <Icon3D e={c.icon} size={22} />
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Sheet>
  )
}
