'use client'
import Link from 'next/link'
import { Icon3D, btn } from '@/components/ui'
export default function NotFound() {
  return (
    <div className="grid min-h-[70dvh] place-items-center px-6 text-center">
      <div>
        <Icon3D e="🦌" size={110} className="mx-auto" />
        <h1 className="mt-3 font-gala text-3xl font-semibold">Este reno se ha perdido</h1>
        <p className="mt-1 text-gris">La página que buscas no existe.</p>
        <Link href="/" className={btn('primary') + ' mt-5'}>
          Volver al inicio
        </Link>
      </div>
    </div>
  )
}
