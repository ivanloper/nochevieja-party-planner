'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, PartyPopper } from 'lucide-react'
import { useApp } from '@/components/app'
import { Garland, Snow } from '@/components/ui'
import { joinInfo, planExists, type JoinInfo } from '@/lib/plan'
import { OLD_YEAR } from '@/party.config'
export default function Welcome() {
  const { ready, me } = useApp(),
    [made, setMade] = useState<boolean | null>(null),
    [signup, setSignup] = useState<JoinInfo | null>(null),
    [query, setQuery] = useState('')
  useEffect(() => {
    setQuery(location.search)
    void joinInfo().then(setSignup, () => setSignup(null))
  }, [])
  // Con el plan ya creado no se ofrece montar otro
  useEffect(() => {
    void planExists().then(setMade, () => setMade(false))
  }, [])
  const second =
    'mt-3 flex min-h-12 items-center justify-center rounded-full bg-white/12 px-5 font-semibold text-marfil ring-1 ring-white/25'
  return (
    <main className="relative mx-auto flex min-h-dvh flex-col overflow-hidden bg-[radial-gradient(110%_70%_at_50%_30%,#2a3a80_0%,#151d45_45%,#080d1c_100%)] text-marfil lg:grid lg:grid-cols-2 lg:items-center">
      <Snow n={26} />
      <Garland className="absolute inset-x-0 -top-3 z-10 h-20 opacity-95 lg:h-28" />
      <div className="relative flex min-h-0 flex-1 items-start justify-center lg:h-dvh">
        <img
          src="/bola.webp"
          width={1000}
          height={1250}
          alt="Bola de Navidad de cristal: dentro, cuatro amigos brindan en un apartamento junto al árbol y los fuegos artificiales"
          className="balancea relative z-20 h-[min(57dvh,118vw)] w-auto max-w-none lg:h-[88dvh]"
        />
      </div>
      <div className="relative z-20 mx-auto w-full max-w-[460px] px-6 pb-[max(22px,env(safe-area-inset-bottom))] text-center lg:text-left">
        <p className="text-sm font-bold text-[#f6dcae]">
          {ready && me ? `¡Hola, ${me.display_name}!` : `¡Se acaba ${OLD_YEAR}! Empieza lo bueno`}
        </p>
        <h1 className="mt-1.5 font-gala text-[clamp(30px,8.6vw,40px)] leading-[1.06] font-semibold lg:text-6xl">
          La última noche del año merece estar bien preparada.
        </h1>
        <p className="mx-auto mt-3 max-w-[340px] text-[15px] leading-snug text-marfil/85 lg:mx-0 lg:max-w-md lg:text-lg">
          Organiza la cena, la compra, los looks y todos los detalles de Nochevieja en un único sitio.
        </p>
        <Link
          href={ready ? '/' : signup?.places ? '/registro/' + query : '/acceder/'}
          className="pulsar mt-6 flex h-[60px] items-center rounded-full bg-granate p-1.5 text-white shadow-[0_12px_28px_-8px_rgb(143_16_39/.7)]"
        >
          <span className="grid size-12 place-items-center rounded-full bg-white text-granate">
            <ChevronRight size={22} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1 truncate px-2 text-center text-[17px] font-semibold">
            {ready && me
              ? `Continuar como ${me.display_name}${me.username ? ` · @${me.username}` : ''}`
              : signup?.places
                ? 'Apuntarme'
                : 'Entrar con mi usuario'}
          </span>
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15">
            <PartyPopper size={21} />
          </span>
        </Link>
        {!ready && !!signup?.places && (
          <Link href="/acceder/" className={second}>
            Ya me apunté: entrar
          </Link>
        )}
        {!ready && signup?.places === 0 && (
          <p className="mt-3 text-sm font-semibold text-marfil/85">Ya estáis todos: no quedan plazas.</p>
        )}
        {!ready && made === false && (
          <Link href="/entrar/" className={second}>
            Soy quien organiza: crear el plan
          </Link>
        )}
        {!ready && (
          <Link
            href="/unirse/"
            className="mt-2 mr-5 inline-flex min-h-11 items-center text-sm font-semibold text-marfil/85"
          >
            Tengo una invitación
          </Link>
        )}
        <Link href="/manual/" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-marfil/85">
          Cómo funciona
        </Link>
      </div>
    </main>
  )
}
