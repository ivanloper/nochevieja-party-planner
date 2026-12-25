'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Download,
  Images,
  Minus,
  Plus,
  RefreshCcw,
  RotateCw,
  Save,
  Share2,
  SwitchCamera,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import { FRAMES, STICKERS, canShare, compose, crop, drawFrame, type FrameKey, type Sticker } from '@/lib/photo'
import { downloadFile } from '@/lib/ics'
import { insert, saveImage } from '@/lib/db'
import { tick, unlockAudio } from '@/lib/sound'
import { usePlan } from './app'
import { Btn } from './ui'
import { NEW_YEAR, PARTY } from '@/party.config'
const Dark = ({ label, on, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; on?: boolean }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`pulsar relative grid size-12 shrink-0 place-items-center rounded-full text-white ${on ? 'bg-granate' : 'bg-white/18'}`}
    {...p}
  />
)
export function Studio({ challenge, onClose }: { challenge: string; onClose: () => void }) {
  const { eventId, me, toast } = usePlan()
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    stage = useRef<HTMLDivElement>(null),
    over = useRef<HTMLCanvasElement>(null),
    gal = useRef<HTMLInputElement>(null),
    ids = useRef(0),
    dlg = useRef<HTMLDialogElement>(null)
  const [front, setFront] = useState(false),
    [cam, setCam] = useState<'cargando' | 'ok' | 'no'>('cargando'),
    [post, setPost] = useState(false),
    [base, setBase] = useState<HTMLCanvasElement | null>(null),
    [url, setUrl] = useState('')
  const [frame, setFrame] = useState<FrameKey>('guirnalda'),
    [caption, setCaption] = useState(PARTY.name),
    [st, setSt] = useState<Sticker[]>([]),
    [sel, setSel] = useState<number | null>(null),
    [tray, setTray] = useState<'marcos' | 'disfraz'>('marcos')
  const [delay, setDelay] = useState(0),
    [count, setCount] = useState(0),
    [flash, setFlash] = useState(false),
    [blob, setBlob] = useState<Blob | null>(null),
    [saved, setSaved] = useState(false)
  const W = 1080,
    H = post ? 1350 : 1920
  const stop = () => {
    stream.current?.getTracks().forEach(t => t.stop())
    stream.current = null
  }
  useEffect(() => {
    const d = dlg.current!
    if (!d.open) d.showModal()
    return () => {
      d.close()
      stop()
    }
  }, [])
  useEffect(() => {
    if (base) {
      stop()
      return
    }
    let off = false
    setCam('cargando')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCam('no')
      return
    }
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: front ? 'user' : 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } },
      })
      .then(s => {
        if (off) {
          s.getTracks().forEach(t => t.stop())
          return
        }
        stream.current = s
        if (video.current) {
          video.current.srcObject = s
          void video.current.play().catch(() => {})
        }
        setCam('ok')
      })
      .catch(() => {
        if (!off) setCam('no')
      })
    return () => {
      off = true
      stop()
    }
  }, [front, base])
  useEffect(() => {
    const c = over.current
    if (!c) return
    let off = false
    const t = document.createElement('canvas')
    t.width = W
    t.height = H
    void drawFrame(t.getContext('2d')!, W, H, frame, caption).then(() => {
      if (off) return
      c.width = W
      c.height = H
      c.getContext('2d')!.drawImage(t, 0, 0)
    })
    return () => {
      off = true
    }
  }, [frame, caption, H])
  // La imagen final se prepara antes de pulsar Compartir: el menú del móvil exige respuesta inmediata
  useEffect(() => {
    if (!base) {
      setBlob(null)
      return
    }
    setBlob(null)
    setSaved(false)
    let off = false
    const t = setTimeout(() => {
      void compose(base, W, H, frame, caption, st)
        .then(b => {
          if (!off) setBlob(b)
        })
        .catch(() => toast('No se ha podido preparar la foto', { bad: true }))
    }, 200)
    return () => {
      off = true
      clearTimeout(t)
    }
  }, [base, frame, caption, st, H, toast])
  const keep = useCallback((c: HTMLCanvasElement) => {
    setBase(c)
    setUrl(c.toDataURL('image/jpeg', 0.85))
  }, [])
  const shoot = async () => {
    void unlockAudio()
    for (let i = delay; i > 0; i--) {
      setCount(i)
      tick()
      await new Promise(r => setTimeout(r, 1000))
      if (!stream.current) {
        setCount(0)
        return
      }
    }
    setCount(0)
    const v = video.current
    if (!v?.videoWidth) return
    setFlash(true)
    setTimeout(() => setFlash(false), 180)
    keep(crop(v, v.videoWidth, v.videoHeight, W, H, front))
    setSel(null)
  }
  const pick = async (f?: File) => {
    if (!f) return
    try {
      const b = await createImageBitmap(f, { imageOrientation: 'from-image' })
      keep(crop(b, b.width, b.height, W, H, false))
      b.close()
    } catch {
      toast('No se puede abrir esa imagen', { bad: true })
    }
  }
  const add = (s: (typeof STICKERS)[number]) => {
    const id = ++ids.current
    setSt(l => [
      ...l,
      { id, src: s.src, x: 0.5 + ((l.length % 3) - 1) * 0.06 * (l.length ? 1 : 0), y: s.y, w: s.w, rot: 0 },
    ])
    setSel(id)
  }
  const edit = (p: (s: Sticker) => Partial<Sticker>) => setSt(l => l.map(s => (s.id === sel ? { ...s, ...p(s) } : s)))
  const drag = (e: React.PointerEvent, id: number) => {
    e.preventDefault()
    setSel(id)
    const r = stage.current!.getBoundingClientRect(),
      s = st.find(x => x.id === id)!,
      ox = e.clientX,
      oy = e.clientY,
      el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const mv = (m: PointerEvent) => {
      const x = Math.min(1.05, Math.max(-0.05, s.x + (m.clientX - ox) / r.width)),
        y = Math.min(1.05, Math.max(-0.05, s.y + (m.clientY - oy) / r.height))
      setSt(l => l.map(q => (q.id === id ? { ...q, x, y } : q)))
    }
    const up = () => {
      el.removeEventListener('pointermove', mv)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', mv)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }
  const down = () => {
    if (blob) {
      downloadFile(`nochevieja-${NEW_YEAR}.jpg`, blob, 'image/jpeg')
      toast('Foto descargada. Ya puedes subirla a Instagram')
    }
  }
  const share = async () => {
    if (!blob) return
    if (!canShare()) {
      down()
      return
    }
    try {
      await navigator.share({ files: [new File([blob], `nochevieja-${NEW_YEAR}.jpg`, { type: 'image/jpeg' })] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') down()
    }
  }
  const save = async () => {
    if (!blob) return
    setSaved(true)
    await insert('photos', {
      id: crypto.randomUUID(),
      event_id: eventId,
      path: await saveImage(eventId, 'fotos', blob),
      caption,
      challenge: challenge.slice(0, 200),
      created_by: me.id,
    })
    toast('Guardada en el álbum del grupo')
  }
  const cur = st.find(s => s.id === sel)
  return (
    <dialog
      ref={dlg}
      aria-label="Cámara navideña"
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-0 flex h-dvh max-h-none w-full max-w-none flex-col bg-[#150a08] text-white backdrop:bg-black"
    >
      <div className="flex items-center gap-2 px-3 pt-[max(10px,env(safe-area-inset-top))] pb-2">
        <Dark label="Cerrar cámara" onClick={onClose}>
          <X size={21} />
        </Dark>
        <p className="line-clamp-2 flex-1 px-1 text-center text-sm leading-tight font-semibold">{challenge}</p>
        {!base && (
          <Dark
            label={`Temporizador: ${delay || 'sin espera'}`}
            on={delay > 0}
            onClick={() => setDelay(delay === 0 ? 3 : delay === 3 ? 10 : 0)}
          >
            {delay ? <b>{delay}s</b> : <Timer size={20} />}
          </Dark>
        )}
        <button
          type="button"
          onClick={() => {
            if (!base) setPost(!post)
          }}
          disabled={!!base}
          aria-label="Formato"
          className="min-h-12 rounded-full bg-white/18 px-4 text-sm font-semibold"
        >
          {post ? 'Post 4:5' : 'Historia 9:16'}
        </button>
      </div>
      <div className="grid min-h-0 flex-1 place-items-center overflow-hidden px-3" style={{ containerType: 'size' }}>
        <div
          ref={stage}
          onPointerDown={e => {
            if (e.target === e.currentTarget) setSel(null)
          }}
          className="relative touch-none overflow-hidden rounded-[20px] bg-black"
          style={{ aspectRatio: `${W}/${H}`, width: `min(100cqw, calc(100cqh * ${W / H}))` }}
        >
          {base ? (
            <img src={url} alt="Foto hecha" className="pointer-events-none absolute inset-0 size-full object-cover" />
          ) : (
            <video
              ref={video}
              playsInline
              muted
              autoPlay
              className="pointer-events-none absolute inset-0 size-full object-cover"
              style={{ transform: front ? 'scaleX(-1)' : undefined }}
            />
          )}
          {!base && cam === 'no' && (
            <div className="absolute inset-0 grid place-items-center px-8 text-center">
              <div>
                <p className="font-semibold">No puedo usar la cámara</p>
                <p className="mt-1 text-sm text-white/80">Da permiso en el navegador o elige una foto que ya tengas.</p>
                <Btn kind="white" className="mt-4" onClick={() => gal.current?.click()}>
                  <Images size={18} />
                  Elegir foto
                </Btn>
              </div>
            </div>
          )}
          <canvas ref={over} className="pointer-events-none absolute inset-0 size-full" />
          {st.map(s => (
            <img
              key={s.id}
              src={s.src}
              alt=""
              draggable={false}
              onPointerDown={e => drag(e, s.id)}
              className={`absolute cursor-grab touch-none select-none ${s.id === sel ? 'outline-2 outline-offset-4 outline-white/80 outline-dashed' : ''}`}
              style={{
                left: s.x * 100 + '%',
                top: s.y * 100 + '%',
                width: s.w * 100 + '%',
                transform: `translate(-50%,-50%) rotate(${s.rot}deg)`,
              }}
            />
          ))}
          {count > 0 && (
            <div
              aria-live="assertive"
              className="pointer-events-none absolute inset-0 grid place-items-center text-[38cqw] font-extrabold drop-shadow-[0_4px_24px_#000]"
            >
              <span key={count} className="hecho">
                {count}
              </span>
            </div>
          )}
          {flash && <div className="absolute inset-0 bg-white" />}
        </div>
      </div>
      <div className="px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
        {cur ? (
          <div className="flex min-h-[76px] items-center justify-center gap-2.5">
            <Dark label="Más pequeño" onClick={() => edit(s => ({ w: Math.max(0.06, s.w * 0.88) }))}>
              <Minus size={20} />
            </Dark>
            <Dark label="Más grande" onClick={() => edit(s => ({ w: Math.min(1.4, s.w * 1.14) }))}>
              <Plus size={20} />
            </Dark>
            <Dark label="Girar a la izquierda" onClick={() => edit(s => ({ rot: s.rot - 10 }))}>
              <RotateCw size={19} className="-scale-x-100" />
            </Dark>
            <Dark label="Girar a la derecha" onClick={() => edit(s => ({ rot: s.rot + 10 }))}>
              <RotateCw size={19} />
            </Dark>
            <Dark
              label="Quitar complemento"
              onClick={() => {
                setSt(l => l.filter(s => s.id !== sel))
                setSel(null)
              }}
            >
              <Trash2 size={19} />
            </Dark>
            <button type="button" className="min-h-12 px-3 font-semibold" onClick={() => setSel(null)}>
              Listo
            </button>
          </div>
        ) : (
          <div className="sin-barra flex min-h-[76px] items-center gap-2 overflow-x-auto">
            {tray === 'marcos' ? (
              <>
                {FRAMES.map(f => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={frame === f.key}
                    onClick={() => setFrame(f.key)}
                    className={`min-h-12 shrink-0 rounded-full px-4 text-sm font-semibold ${frame === f.key ? 'bg-white text-tinta' : 'bg-white/18'}`}
                  >
                    {f.title}
                  </button>
                ))}
              </>
            ) : (
              STICKERS.map(s => (
                <button
                  key={s.name}
                  type="button"
                  aria-label={'Añadir ' + s.name}
                  onClick={() => add(s)}
                  className="pulsar grid size-[68px] shrink-0 place-items-center rounded-2xl bg-white/18 p-1.5"
                >
                  <img src={s.src} alt="" className="max-h-full max-w-full" />
                </button>
              ))
            )}
          </div>
        )}
        <div className="mt-1 mb-2 flex items-center gap-2">
          <div className="flex rounded-full bg-white/12 p-1">
            {(['marcos', 'disfraz'] as const).map(t => (
              <button
                key={t}
                type="button"
                aria-pressed={tray === t}
                onClick={() => {
                  setTray(t)
                  setSel(null)
                }}
                className={`min-h-10 rounded-full px-4 text-sm font-semibold ${tray === t ? 'bg-granate' : ''}`}
              >
                {t === 'marcos' ? 'Marcos' : 'Disfraz'}
              </button>
            ))}
          </div>
          <input
            aria-label="Texto de la foto"
            placeholder="Texto de la foto"
            maxLength={60}
            value={caption}
            onChange={e => setCaption(e.target.value)}
            className="min-h-12 min-w-0 flex-1 rounded-full bg-white/12 px-4 outline-none placeholder:text-white/60 focus:bg-white/20"
          />
        </div>
        {base ? (
          <div className="flex items-center gap-2">
            <Dark
              label="Repetir la foto"
              onClick={() => {
                setBase(null)
                setUrl('')
              }}
            >
              <RefreshCcw size={20} />
            </Dark>
            <Dark label="Descargar" disabled={!blob} onClick={down}>
              <Download size={20} />
            </Dark>
            <Btn kind="white" className="flex-1 !px-3" disabled={!blob || saved} onClick={() => void save()}>
              <Save size={18} />
              {saved ? 'Guardada' : 'Guardar'}
            </Btn>
            <Btn className="flex-1 !px-3" disabled={!blob} onClick={() => void share()}>
              <Share2 size={18} />
              Compartir
            </Btn>
          </div>
        ) : (
          <div className="flex items-center justify-between px-5">
            <Dark label="Elegir de la galería" onClick={() => gal.current?.click()}>
              <Images size={21} />
            </Dark>
            <button
              type="button"
              aria-label="Hacer foto"
              disabled={cam !== 'ok' || count > 0}
              onClick={() => void shoot()}
              className="pulsar grid size-[74px] place-items-center rounded-full border-4 border-white"
            >
              <span className="size-[56px] rounded-full bg-granate" />
            </button>
            <Dark label={front ? 'Usar cámara trasera' : 'Usar cámara frontal'} onClick={() => setFront(!front)}>
              <SwitchCamera size={21} />
            </Dark>
          </div>
        )}
        <input
          ref={gal}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label="Elegir una foto"
          onChange={e => {
            void pick(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
    </dialog>
  )
}
