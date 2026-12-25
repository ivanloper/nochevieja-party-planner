'use client'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Camera, Download, Share2, Shuffle, Trash2 } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { ActionBar, Btn, Garland, Header, Icon3D, Note, Sheet, useImage } from '@/components/ui'
import { Studio } from '@/components/studio'
import { PHOTO_CHALLENGES, randomInt } from '@/content/games'
import { db, remove, restore } from '@/lib/db'
import { downloadFile } from '@/lib/ics'
import { canShare } from '@/lib/photo'
import { ago } from '@/lib/time'
import type { Photo } from '@/lib/types'
import { NEW_YEAR } from '@/party.config'
export default function Page() {
  return (
    <Suspense>
      <Photos />
    </Suspense>
  )
}
function Thumb({ p, onOpen }: { p: Photo; onOpen: () => void }) {
  const u = useImage(p.path)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Ver foto: ${p.caption || 'sin texto'}`}
      className="pulsar relative aspect-[4/5] overflow-hidden rounded-[18px] bg-arena shadow-suave"
    >
      {u ? (
        <img src={u} alt={p.caption} className="size-full object-cover" />
      ) : (
        <span className="grid h-full place-items-center text-sm text-gris">Cargando…</span>
      )}
    </button>
  )
}
function Photos() {
  const q = useSearchParams(),
    { me, nameOf, toast } = usePlan(),
    photos = useRows('photos').sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
  const [open, setOpen] = useState(false),
    [ch, setCh] = useState(''),
    [view, setView] = useState<Photo | null>(null),
    [card, setCard] = useState<number | null>(null),
    big = useImage(view?.path)
  useEffect(() => {
    if (q.get('hacer')) {
      setCh(q.get('reto') ?? '')
      setOpen(true)
      history.replaceState(null, '', '/fotos/')
    }
  }, [q])
  const start = (t: string) => {
      setCh(t)
      setOpen(true)
    },
    C = card === null ? null : PHOTO_CHALLENGES[card]
  const down = async (p: Photo, share: boolean) => {
    const b = (await db.blobs.get(p.path))?.blob
    if (!b) {
      toast('La foto aún se está descargando')
      return
    }
    if (share && canShare()) {
      try {
        await navigator.share({ files: [new File([b], `nochevieja-${NEW_YEAR}.jpg`, { type: 'image/jpeg' })] })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    downloadFile(`nochevieja-${NEW_YEAR}.jpg`, b, 'image/jpeg')
    toast('Foto descargada')
  }
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header
        back
        title="Fotos navideñas"
        sub="Marcos, gorros, astas y gafas para subirlas a Instagram con espíritu navideño."
      />
      <div className="mx-5 mt-5 rounded-[24px] bg-granate p-5 text-center text-white shadow-boton lg:mx-0">
        {C ? (
          <>
            <Icon3D key={card} e={C.icon} size={78} className="hecho mx-auto" />
            <h2 className="mt-2 text-xl font-extrabold">{C.title}</h2>
            <p className="mx-auto mt-1 max-w-sm text-white/90">{C.text}</p>
            <div className="mt-4 flex justify-center gap-2">
              <Btn kind="white" onClick={() => start(`${C.title}: ${C.text}`)}>
                <Camera size={19} />
                Hacerla
              </Btn>
              <button
                type="button"
                className="min-h-12 rounded-full bg-white/15 px-5 font-semibold"
                onClick={() => setCard((card! + 1 + randomInt(PHOTO_CHALLENGES.length - 1)) % PHOTO_CHALLENGES.length)}
              >
                Otro reto
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-end justify-center gap-1">
              <img src="/disfraz/gorro.webp" alt="" width={92} />
              <img src="/disfraz/astas.webp" alt="" width={104} />
              <img src="/disfraz/gafas.webp" alt="" width={104} className="mb-3" />
            </div>
            <h2 className="mt-3 text-xl font-extrabold">Reto de foto en grupo</h2>
            <p className="mt-1 text-white/90">Saca uno al azar y que nadie se escaquee.</p>
            <Btn kind="white" className="mt-4" onClick={() => setCard(randomInt(PHOTO_CHALLENGES.length))}>
              <Shuffle size={18} />
              Sacar un reto
            </Btn>
          </>
        )}
      </div>
      <section className="mt-7 px-5 lg:px-0">
        <h2 className="mb-3 text-[19px] font-bold">Álbum del grupo</h2>
        {photos.length ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {photos.map(p => (
              <Thumb key={p.id} p={p} onOpen={() => setView(p)} />
            ))}
          </div>
        ) : (
          <p className="tarjeta p-6 text-center text-gris">
            Las fotos que guardéis aparecerán aquí. Solo las ve la gente de vuestro plan.
          </p>
        )}
      </section>
      <section className="mt-7 px-5 lg:px-0">
        <h2 className="mb-3 text-[19px] font-bold">Todos los retos</h2>
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {PHOTO_CHALLENGES.map(c => (
            <li key={c.title}>
              <button
                type="button"
                onClick={() => start(`${c.title}: ${c.text}`)}
                className="tarjeta pulsar flex w-full items-center gap-3.5 p-3.5 text-left"
              >
                <Icon3D e={c.icon} size={46} />
                <span className="flex-1">
                  <b className="block leading-tight">{c.title}</b>
                  <span className="text-[13px] leading-snug text-gris">{c.text}</span>
                </span>
                <Camera size={20} className="shrink-0 text-granate" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <div className="mx-5 mt-6 lg:mx-0">
        <Note>Pide permiso antes de publicar una foto en la que salga más gente.</Note>
      </div>
      <ActionBar label="En el álbum" value={photos.length === 1 ? '1 foto' : `${photos.length} fotos`}>
        <Btn onClick={() => start('')}>
          <Camera size={20} />
          Hacer foto
        </Btn>
      </ActionBar>
      {open && <Studio challenge={ch} onClose={() => setOpen(false)} />}
      <Sheet
        open={!!view}
        onClose={() => setView(null)}
        title={view?.caption || 'Foto'}
        footer={
          view && (
            <div className="flex gap-2">
              {(me.role === 'owner' || view.created_by === me.id) && (
                <Btn
                  kind="soft"
                  aria-label="Eliminar foto"
                  className="!px-4"
                  onClick={() => {
                    const v = view
                    void remove('photos', v.id)
                    setView(null)
                    toast('Foto eliminada', { undo: () => void restore('photos', v.id) })
                  }}
                >
                  <Trash2 size={18} />
                </Btn>
              )}
              <Btn kind="soft" aria-label="Descargar foto" className="!px-4" onClick={() => void down(view, false)}>
                <Download size={18} />
              </Btn>
              <Btn full onClick={() => void down(view, true)}>
                <Share2 size={18} />
                Compartir
              </Btn>
            </div>
          )
        }
      >
        {view && (
          <>
            {big ? (
              <img src={big} alt={view.caption} className="mx-auto max-h-[60dvh] rounded-[20px]" />
            ) : (
              <p className="py-16 text-center text-gris">Cargando…</p>
            )}
            <p className="mt-3 text-center text-sm text-gris">
              {view.challenge && <span className="block font-medium text-tinta">{view.challenge}</span>}
              {nameOf(view.created_by)} · {ago(view.created_at!)}
            </p>
          </>
        )}
      </Sheet>
    </>
  )
}
