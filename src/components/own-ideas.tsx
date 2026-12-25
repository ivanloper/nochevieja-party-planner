'use client'
// Looks y playlists que añade el grupo. Los ve todo el mundo; los cambia quien los añadió o quien organiza.
import { useEffect, useRef, useState } from 'react'
import { Camera, ExternalLink, Image as Gallery, Pencil, Plus, Trash2 } from 'lucide-react'
import { insert, remove, restore, saveImage, update } from '@/lib/db'
import { webUrl } from '@/lib/link'
import { shrink } from '@/lib/photo'
import type { OwnLook, Playlist } from '@/lib/types'
import { usePlan, useRows } from './app'
import { Btn, Field, Icon3D, RoundBtn, Sheet, useImage } from './ui'

/** Lo añadido por el grupo, lo más nuevo primero. */
export function useOwn<T extends 'looks' | 'playlists'>(table: T) {
  return useRows(table)
    .filter(x => !x.deleted_at)
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
}
export function useMine() {
  const { me } = usePlan()
  return (x: { created_by: string | null }) => me.role === 'owner' || x.created_by === me.id
}

export function LookPicture({ look }: { look: OwnLook }) {
  const url = useImage(look.image_path)
  return url ? (
    <img src={url} alt={look.title} className="h-48 w-full rounded-[16px] object-cover object-top lg:h-72" />
  ) : (
    <span className="grid h-48 place-items-center rounded-[16px] bg-[radial-gradient(circle_at_50%_35%,#fff,#eee3d2)] lg:h-72">
      <Icon3D e={look.gender === 'mujer' ? '👗' : '🤵'} size={96} />
    </span>
  )
}

export function LookSheet({
  open,
  onClose,
  gender,
  look,
}: {
  open: boolean
  onClose: () => void
  gender: OwnLook['gender']
  look?: OwnLook
}) {
  const { eventId, me, toast } = usePlan(),
    blank = { title: '', text: '', items: '' }
  const [f, setF] = useState(blank),
    [pic, setPic] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  const cam = useRef<HTMLInputElement>(null),
    gal = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) {
      setF(look ? { title: look.title, text: look.text, items: look.items.join('\n') } : blank)
      setPic(null)
      setErr('')
    }
    // Solo al abrir: un cambio que llegue de otra persona no pisa lo que se está escribiendo
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [open, look?.id])
  const save = async () => {
    setBusy(true)
    setErr('')
    try {
      const v = {
        title: f.title.trim(),
        text: f.text.trim(),
        items: f.items
          .split('\n')
          .map(s => s.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 20),
      }
      const image = pic ? { image_path: await saveImage(eventId, 'fotos', await shrink(pic)) } : {}
      if (look) await update('looks', look.id, { ...v, ...image })
      else
        await insert('looks', {
          id: crypto.randomUUID(),
          event_id: eventId,
          created_by: me.id,
          gender,
          image_path: null,
          ...v,
          ...image,
        })
      toast('Look guardado')
      onClose()
    } catch {
      setErr('No se ha podido leer la foto. Prueba con otra.')
    } finally {
      setBusy(false)
    }
  }
  const drop = () => {
    if (!look) return
    void remove('looks', look.id)
    toast('Look eliminado', { undo: () => void restore('looks', look.id) })
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={look ? 'Editar look' : `Nuevo look de ${gender}`}
      footer={
        <div className="flex gap-2">
          {look && (
            <RoundBtn label="Eliminar look" className="!size-12 !text-granate" onClick={drop}>
              <Trash2 size={19} />
            </RoundBtn>
          )}
          <Btn full disabled={!f.title.trim() || busy} onClick={() => void save()}>
            Guardar look
          </Btn>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre del look">
          <input
            className="campo"
            maxLength={80}
            value={f.title}
            onChange={e => setF({ ...f, title: e.target.value })}
          />
        </Field>
        <Field label="Descripción (opcional)">
          <input
            className="campo"
            maxLength={300}
            value={f.text}
            onChange={e => setF({ ...f, text: e.target.value })}
          />
        </Field>
        <Field label="Prendas, una por línea (opcional)" hint="Luego se pueden pasar a la lista de ropa con un toque.">
          <textarea
            className="campo"
            rows={4}
            placeholder={'Camisa blanca\nPantalón negro'}
            value={f.items}
            onChange={e => setF({ ...f, items: e.target.value })}
          />
        </Field>
        <div>
          <span className="mb-1.5 block text-sm font-semibold">Foto (opcional)</span>
          <div className="flex flex-wrap gap-2">
            <Btn kind="soft" onClick={() => cam.current?.click()}>
              <Camera size={18} />
              Hacer foto
            </Btn>
            <Btn kind="soft" onClick={() => gal.current?.click()}>
              <Gallery size={18} />
              Elegir foto
            </Btn>
          </div>
          <p className="mt-1.5 text-[13px] text-gris">
            {pic
              ? 'Foto elegida.'
              : look?.image_path
                ? 'Ya tiene foto; elige otra para cambiarla.'
                : 'Sin foto se ve con un icono.'}
          </p>
          <input
            ref={cam}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={e => setPic(e.target.files?.[0] ?? null)}
          />
          <input ref={gal} type="file" accept="image/*" hidden onChange={e => setPic(e.target.files?.[0] ?? null)} />
        </div>
        {err && (
          <p role="alert" className="text-sm font-semibold text-granate">
            {err}
          </p>
        )}
      </div>
    </Sheet>
  )
}

function PlaylistSheet({ open, onClose, list }: { open: boolean; onClose: () => void; list?: Playlist }) {
  const { eventId, me, toast } = usePlan(),
    [title, setTitle] = useState(''),
    [url, setUrl] = useState(''),
    [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setTitle(list?.title ?? '')
      setUrl(list?.url ?? '')
      setErr('')
    }
    // Solo al abrir: un cambio que llegue de otra persona no pisa lo que se está escribiendo
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [open, list?.id])
  const save = async () => {
    const link = webUrl(url)
    if (!link) return setErr('Ese enlace no vale. Copia el de Spotify, YouTube u otra web y pégalo aquí.')
    const v = { title: title.trim(), url: link }
    if (list) await update('playlists', list.id, v)
    else await insert('playlists', { id: crypto.randomUUID(), event_id: eventId, created_by: me.id, ...v })
    toast('Playlist guardada')
    onClose()
  }
  const drop = () => {
    if (!list) return
    void remove('playlists', list.id)
    toast('Playlist eliminada', { undo: () => void restore('playlists', list.id) })
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={list ? 'Editar playlist' : 'Nueva playlist'}
      footer={
        <div className="flex gap-2">
          {list && (
            <RoundBtn label="Eliminar playlist" className="!size-12 !text-granate" onClick={drop}>
              <Trash2 size={19} />
            </RoundBtn>
          )}
          <Btn full disabled={!title.trim() || !url.trim()} onClick={() => void save()}>
            Guardar playlist
          </Btn>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Título">
          <input className="campo" maxLength={80} value={title} onChange={e => setTitle(e.target.value)} />
        </Field>
        <Field label="Enlace" hint="Spotify, YouTube, Apple Music… Pega la dirección que da «Compartir».">
          <input
            className="campo"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            maxLength={600}
            value={url}
            onChange={e => {
              setUrl(e.target.value)
              setErr('')
            }}
          />
        </Field>
        {err && (
          <p role="alert" className="text-sm font-semibold text-granate">
            {err}
          </p>
        )}
      </div>
    </Sheet>
  )
}

export function Playlists() {
  const lists = useOwn('playlists'),
    mine = useMine(),
    { nameOf } = usePlan()
  const [open, setOpen] = useState(false),
    [edit, setEdit] = useState<Playlist>()
  return (
    <section className="mt-6 px-5 lg:px-0">
      <h2 className="mb-3 text-[19px] font-bold">Vuestras playlists</h2>
      {lists.length > 0 ? (
        <ul className="tarjeta mb-3 divide-y divide-borde/70">
          {lists.map(p => (
            <li key={p.id} className="flex items-center gap-3 p-3.5">
              <Icon3D e="🎶" size={38} />
              <div className="min-w-0 flex-1">
                <b className="block leading-tight break-words">{p.title}</b>
                {p.created_by && <span className="text-[13px] text-gris">De {nameOf(p.created_by)}</span>}
              </div>
              {mine(p) && (
                <RoundBtn
                  label={'Editar ' + p.title}
                  onClick={() => {
                    setEdit(p)
                    setOpen(true)
                  }}
                >
                  <Pencil size={17} />
                </RoundBtn>
              )}
              <a
                href={p.url}
                target="_blank"
                rel="noreferrer"
                aria-label={'Abrir ' + p.title}
                className="pulsar grid min-h-11 shrink-0 grid-flow-col place-items-center gap-1.5 rounded-full bg-granate px-3.5 text-[13px] font-semibold text-white"
              >
                Abrir
                <ExternalLink size={14} />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-[15px] text-gris">
          Todavía no hay ninguna. Pega el enlace de la que quieras que suene.
        </p>
      )}
      <Btn
        kind="soft"
        onClick={() => {
          setEdit(undefined)
          setOpen(true)
        }}
      >
        <Plus size={18} />
        Añadir playlist
      </Btn>
      <PlaylistSheet open={open} onClose={() => setOpen(false)} list={edit} />
    </section>
  )
}
