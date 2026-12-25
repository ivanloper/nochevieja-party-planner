'use client'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, X } from 'lucide-react'
import { codepoint } from '@/lib/icons'
import { db } from '@/lib/db'
import { supabase } from '@/lib/supabase'

export function Icon3D({
  e,
  size = 32,
  className = '',
  alt = '',
}: {
  e: string
  size?: number
  className?: string
  alt?: string
}) {
  const [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [e])
  if (bad)
    return (
      <span
        className={className}
        style={{ fontSize: size * 0.82, lineHeight: 1 }}
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={!alt}
      >
        {e}
      </span>
    )
  return (
    <img
      src={`/icons/${codepoint(e)}.webp`}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={!alt}
      onError={() => setBad(true)}
      draggable={false}
      className={'shrink-0 select-none ' + className}
      style={{ width: size, height: size }}
    />
  )
}
/** Imagen privada: primero la copia del móvil; si no, la descarga con permiso y la guarda. */
export function useImage(path?: string | null) {
  const row = useLiveQuery(async () => (path ? ((await db.blobs.get(path)) ?? null) : null), [path])
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!row) return
    const u = URL.createObjectURL(row.blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [row])
  useEffect(() => {
    if (!path || row !== null || !supabase) return
    let off = false
    supabase.storage
      .from('fiesta')
      .download(path)
      .then(({ data }) => {
        if (data && !off) void db.blobs.put({ path, blob: data, event_id: path.split('/')[0] })
      })
    return () => {
      off = true
    }
  }, [path, row])
  return row ? url : undefined
}
export function Avatar({ a, size = 40, name = '' }: { a?: string; size?: number; name?: string }) {
  const photo = a?.includes('/') ? a : null
  const url = useImage(photo)
  return (
    <span
      title={name || undefined}
      className="inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#f9dfe1]"
      style={{ width: size, height: size }}
    >
      {photo ? (
        url ? (
          <img src={url} alt="" className="size-full object-cover" />
        ) : (
          <Icon3D e="🎅" size={size * 0.7} />
        )
      ) : (
        <Icon3D e={a || '🎅'} size={size * 0.76} />
      )}
    </span>
  )
}
export const Photo = ({ k, className = '', alt = '' }: { k: string; className?: string; alt?: string }) => (
  <img
    src={`/fotos/${k}.webp`}
    alt={alt}
    loading="lazy"
    decoding="async"
    className={'bg-arena object-cover ' + className}
  />
)

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: 'primary' | 'soft' | 'ghost' | 'white'
  full?: boolean
}
const kinds = {
  primary: 'bg-granate text-white shadow-boton hover:bg-vino',
  soft: 'bg-arena text-tinta hover:bg-borde',
  ghost: 'text-granate hover:bg-granate/7',
  white: 'bg-white text-tinta shadow-suave',
}
export const btn = (kind: keyof typeof kinds = 'primary', full = false) =>
  `pulsar inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[15px] leading-tight font-semibold ${kinds[kind]} ${full ? 'w-full' : ''}`
export const Btn = ({ kind = 'primary', full, className = '', type = 'button', ...p }: BtnProps) => (
  <button type={type} className={btn(kind, full) + ' ' + className} {...p} />
)
export const RoundBtn = ({
  label,
  className = '',
  red,
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; red?: boolean }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`pulsar relative grid size-11 shrink-0 place-items-center rounded-full ${red ? 'bg-granate text-white shadow-boton' : 'bg-white text-tinta shadow-suave'} ${className}`}
    {...p}
  />
)

export function Header({
  title,
  sub,
  actions,
  back,
}: {
  title: string
  sub?: ReactNode
  actions?: ReactNode
  back?: boolean | string
}) {
  const r = useRouter()
  return (
    <header className="px-5 pt-[max(16px,env(safe-area-inset-top))] lg:px-0 lg:pt-8">
      {(back || actions) && (
        <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
          {back ? (
            <RoundBtn
              label="Volver"
              onClick={() => (typeof back === 'string' ? r.push(back) : history.length > 1 ? r.back() : r.push('/'))}
            >
              <ChevronLeft size={21} />
            </RoundBtn>
          ) : (
            <span />
          )}
          <div className="flex gap-2.5">{actions}</div>
        </div>
      )}
      <h1 className="font-gala text-[32px] leading-[1.06] font-semibold lg:text-5xl">{title}</h1>
      {sub && <div className="mt-1.5 text-[15px] leading-snug text-gris">{sub}</div>}
    </header>
  )
}
export const Section = ({
  title,
  more,
  children,
  className = '',
}: {
  title: string
  more?: ReactNode
  children: ReactNode
  className?: string
}) => (
  <section className={'mt-7 ' + className}>
    <div className="mb-3 flex items-baseline justify-between gap-3 px-5 lg:px-0">
      <h2 className="text-[19px] font-bold">{title}</h2>
      {more}
    </div>
    {children}
  </section>
)
export const More = ({ href, children = 'Ver todo' }: { href: string; children?: ReactNode }) => (
  <Link href={href} className="-my-2 shrink-0 py-2 text-sm font-semibold text-granate">
    {children}
  </Link>
)
export const Row = ({ children }: { children: ReactNode }) => (
  <div className="sin-barra flex snap-x scroll-px-5 gap-3.5 overflow-x-auto px-5 pt-1 pb-5 lg:-mx-3 lg:px-3">
    {children}
  </div>
)
export const Stats = ({ items }: { items: { icon: ReactNode; text: ReactNode }[] }) => (
  <div className="flex divide-x divide-borde py-1">
    {items.map((s, i) => (
      <div
        key={i}
        className="flex flex-1 flex-col items-center gap-1.5 px-2 text-center text-[13px] leading-tight font-semibold"
      >
        <span className="text-tinta">{s.icon}</span>
        {s.text}
      </div>
    ))}
  </div>
)
export function Segmented<K extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: K
  onChange: (k: K) => void
  options: [K, ReactNode][]
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="sin-barra flex overflow-x-auto rounded-full bg-arena p-1">
      {options.map(([k, t]) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={`min-h-11 flex-1 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors ${value === k ? 'bg-granate text-white shadow-boton' : 'text-tinta'}`}
        >
          {t}
        </button>
      ))}
    </div>
  )
}
export const Progress = ({ v, label }: { v: number; label: string }) => (
  <div
    role="progressbar"
    aria-label={label}
    aria-valuenow={Math.round(v * 100)}
    aria-valuemin={0}
    aria-valuemax={100}
    className="h-2 overflow-hidden rounded-full bg-arena"
  >
    <div className="h-full rounded-full bg-granate transition-[width] duration-500" style={{ width: v * 100 + '%' }} />
  </div>
)
export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-semibold">{label}</span>
    {children}
    {hint && <span className="mt-1.5 block text-[13px] text-gris">{hint}</span>}
  </label>
)
export function Toggle({
  on,
  onChange,
  label,
  hint,
}: {
  on: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-14 w-full items-center gap-4 py-2 text-left"
    >
      <span className="flex-1">
        <span className="block text-[15px] font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] leading-snug text-gris">{hint}</span>}
      </span>
      <span className={`h-8 w-13 shrink-0 rounded-full p-1 transition-colors ${on ? 'bg-granate' : 'bg-[#cfc6b8]'}`}>
        <span
          className={`block size-6 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`}
        />
      </span>
    </button>
  )
}
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 100,
  label,
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-full bg-arena p-1">
      <button
        type="button"
        aria-label="Menos"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="pulsar grid size-11 place-items-center rounded-full bg-white text-xl font-semibold shadow-suave"
      >
        −
      </button>
      <output className="min-w-11 text-center font-bold tabular-nums">{value}</output>
      <button
        type="button"
        aria-label="Más"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="pulsar grid size-11 place-items-center rounded-full bg-granate text-xl font-semibold text-white"
      >
        +
      </button>
    </div>
  )
}
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      document.documentElement.style.overflow = 'hidden'
    }
    return () => {
      document.documentElement.style.overflow = ''
      if (d.open) d.close()
    }
  }, [open])
  if (!open) return null
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
      onClick={e => {
        if (e.target === ref.current) onClose()
      }}
      className="fixed inset-0 m-0 flex h-dvh max-h-none w-full max-w-none items-end justify-center bg-transparent p-0 backdrop:bg-[#2b120d]/55 backdrop:backdrop-blur-[2px] sm:items-center"
    >
      <div className="hoja flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-marfil shadow-2xl sm:max-w-[480px] sm:rounded-[28px]">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
          <h2 id={id} className="text-xl font-bold">
            {title}
          </h2>
          <RoundBtn label="Cerrar" onClick={onClose}>
            <X size={19} />
          </RoundBtn>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">{children}</div>
        {footer && (
          <div className="border-t border-borde bg-white px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  )
}
export const Empty = ({ e, title, children }: { e: string; title: string; children?: ReactNode }) => (
  <div className="tarjeta mx-5 flex flex-col items-center gap-2 px-6 py-9 text-center lg:mx-0">
    <Icon3D e={e} size={72} />
    <p className="mt-1 text-lg font-bold">{title}</p>
    {children && <div className="flex max-w-sm flex-col items-center text-[15px] text-gris">{children}</div>}
  </div>
)
export const Note = ({ children, tone = 'gold' }: { children: ReactNode; tone?: 'gold' | 'red' }) => (
  <div
    className={`rounded-2xl px-4 py-3 text-sm leading-snug ${tone === 'red' ? 'bg-[#fbe4e7] text-vino' : 'bg-[#f6ead2] text-[#5b4317]'}`}
  >
    {children}
  </div>
)
/** Barra de acción de las fichas (encima de la navegación en móvil). */
export const ActionBar = ({
  label,
  value,
  children,
}: {
  label?: ReactNode
  value?: ReactNode
  children: ReactNode
}) => (
  <div className="no-imprimir fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 border-t border-borde bg-white/95 px-5 py-2.5 backdrop-blur lg:sticky lg:bottom-6 lg:mt-8 lg:rounded-full lg:border lg:shadow-suave">
    {value !== undefined && (
      <div className="mr-auto min-w-0 leading-tight">
        <div className="text-xs text-gris">{label}</div>
        <div className="truncate text-lg font-extrabold">{value}</div>
      </div>
    )}
    {children}
  </div>
)
export const Garland = ({ className = 'h-14' }: { className?: string }) => (
  <div aria-hidden className={'guirnalda pointer-events-none ' + className} />
)
/** Hilo de bombillas como el de la referencia. */
export function Lights({ className = '' }: { className?: string }) {
  const n = 14,
    id = useId() // propio de cada tira: con uno repetido, la copia oculta deja las demás sin color
  return (
    <svg
      aria-hidden
      viewBox="0 0 390 34"
      preserveAspectRatio="xMidYMin slice"
      className={'pointer-events-none block w-full ' + className}
    >
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor="#fff6d8" />
          <stop offset=".55" stopColor="#ffd267" />
          <stop offset="1" stopColor="#e9a72c" />
        </radialGradient>
      </defs>
      <path d="M-5 2 Q 97 26 195 7 T 395 2" fill="none" stroke="#8b7a5a" strokeWidth="1.1" />
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n,
          x = t * 390,
          y =
            x < 195
              ? 2 + 24 * 2 * (x / 195) * (1 - x / 195) + 5 * (x / 195) ** 2
              : 7 -
                24 * 2 * ((x - 195) / 200) * (1 - (x - 195) / 200) * 0.45 -
                5 * ((x - 195) / 200) ** 2 +
                6 * Math.sin((Math.PI * (x - 195)) / 200)
        return (
          <g key={i} className="bombilla" style={{ animationDelay: ((i * 0.37) % 2.8) + 's' }}>
            <rect x={x - 1.6} y={y} width="3.2" height="4" rx=".8" fill="#6d5b3a" />
            <ellipse cx={x} cy={y + 8} rx="3.6" ry="4.9" fill={`url(#${id})`} />
          </g>
        )
      })}
    </svg>
  )
}
export function Snow({ n = 16 }: { n?: number }) {
  const [on, setOn] = useState(false)
  useEffect(() => setOn(true), [])
  if (!on) return null
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: n }, (_, i) => {
        const s = 7 + ((i * 37) % 13)
        return (
          <span
            key={i}
            className="copo"
            style={{
              left: ((i * 61) % 100) + '%',
              fontSize: s,
              opacity: 0.45 + (i % 5) / 9,
              animationDuration: 11 + ((i * 7) % 12) + 's',
              animationDelay: -((i * 5) % 20) + 's',
              ['--dx' as string]: ((i % 7) - 3) * 14 + 'px',
            }}
          >
            {i % 3 ? '●' : '❄'}
          </span>
        )
      })}
    </div>
  )
}
export function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {Array.from({ length: 70 }, (_, i) => (
        <span
          key={i}
          className="confeti"
          style={{
            left: ((i * 47) % 100) + '%',
            background: ['#b5283d', '#d9b66f', '#fff', '#087c59'][i % 4],
            animationDuration: 2.6 + (i % 9) / 4 + 's',
            animationDelay: (i % 12) / 14 + 's',
            ['--dx' as string]: ((i % 11) - 5) * 18 + 'px',
          }}
        />
      ))}
    </div>
  )
}
