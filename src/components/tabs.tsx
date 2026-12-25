'use client'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
const TABS = [
  ['/listas/', 'Mis listas'],
  ['/catalogo/', 'Catálogo'],
  ['/compra/', 'Compra común'],
  ['/mi/', 'Mi actividad'],
  ['/participantes/', 'Participantes'],
] as const
/** Las cinco caras de la organización, a un toque. */
export function Tabs() {
  const path = usePathname(),
    nav = useRef<HTMLElement>(null)
  // La pestaña activa siempre a la vista, también en los móviles estrechos
  useEffect(() => {
    const n = nav.current,
      a = n?.querySelector<HTMLElement>('[aria-current]')
    if (n && a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.clientWidth) / 2
  }, [path])
  return (
    <nav
      ref={nav}
      aria-label="Organización"
      className="sin-barra relative mt-4 flex gap-1.5 overflow-x-auto px-5 lg:px-0"
    >
      {TABS.map(([h, t]) => {
        const on = path.startsWith(h.slice(0, -1))
        return (
          <Link
            key={h}
            href={h}
            aria-current={on ? 'page' : undefined}
            className={`flex min-h-12 shrink-0 items-center justify-center rounded-2xl px-3.5 text-[13px] leading-tight font-semibold whitespace-nowrap ${on ? 'bg-granate text-white shadow-boton' : 'bg-arena'}`}
          >
            {t}
          </Link>
        )
      })}
    </nav>
  )
}
