'use client'
import Link from 'next/link'
import { ChevronRight, Navigation, Phone } from 'lucide-react'
import { useRows, usePlan } from '@/components/app'
import { Garland, Header, Icon3D, Note, Photo } from '@/components/ui'
import { SEARCHES, mapRoute, mapSearch, tel } from '@/content/places'
import { PARTY } from '@/party.config'
export default function MapPage() {
  const { event } = usePlan(),
    acc = useRows('accommodation'),
    a = acc.find(x => x.id === event.accommodation_id) ?? acc[0],
    home = a?.address || undefined,
    near = home ? ' cerca de ' + home : ' cerca de mí'
  const Ext = ({ h, children, label, red }: { h: string; children: React.ReactNode; label: string; red?: boolean }) => (
    <a
      href={h}
      {...(h.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
      aria-label={label}
      className={`pulsar grid size-11 shrink-0 place-items-center rounded-full ${red ? 'bg-granate text-white' : 'bg-arena'}`}
    >
      {children}
    </a>
  )
  return (
    <>
      <Garland className="h-12 lg:hidden" />
      <Header title="Mapa y ayuda" sub="Lo que podáis necesitar cerca de la fiesta." />
      <a
        href={tel(PARTY.emergencyNumber)}
        className="pulsar mx-5 mt-5 flex items-center gap-4 rounded-[22px] bg-[#b5283d] p-4 text-white shadow-boton lg:mx-0"
      >
        <Icon3D e="🚑" size={60} />
        <span className="flex-1">
          <b className="block text-[clamp(19px,5.500vw,24px)] leading-tight font-extrabold">
            EMERGENCIAS&nbsp;{PARTY.emergencyNumber}
          </b>
          <span className="text-sm">Llama gratis, a cualquier hora y en varios idiomas.</span>
        </span>
        <Phone size={26} />
      </a>
      <p className="mx-5 mt-2 text-sm text-gris lg:mx-0">
        Ante una emergencia vital llama siempre al {PARTY.emergencyNumber} antes que a un hospital.
      </p>
      <Link href="/alojamiento/" className="tarjeta mx-5 mt-5 flex items-center gap-3.5 p-2.5 lg:mx-0">
        <Photo k="salon" alt="" className="size-20 rounded-[16px]" />
        <span className="min-w-0 flex-1">
          <b className="block">Vuestro alojamiento</b>
          <span className="line-clamp-2 text-[13px] text-gris">{home ?? 'Añade la dirección para buscar cerca'}</span>
        </span>
        <ChevronRight className="mr-2 text-gris" />
      </Link>
      <section className="mt-7 px-5 lg:px-0">
        <h2 className="mb-3 text-[19px] font-bold">Buscar cerca</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {SEARCHES.map(([e, t, q]) => (
            <a
              key={t}
              href={mapSearch(q + near)}
              target="_blank"
              rel="noreferrer"
              className="tarjeta pulsar flex min-h-[76px] items-center gap-2 p-2.5"
            >
              <Icon3D e={e} size={34} />
              <b className="min-w-0 text-[14px] leading-tight">{t}</b>
            </a>
          ))}
        </div>
        <p className="mt-2 text-[13px] text-gris">Se abre en Google Maps, con horarios y sitios actualizados.</p>
      </section>
      {PARTY.shops.length > 0 && (
        <section className="mt-7 px-5 lg:px-0">
          <h2 className="mb-3 text-[19px] font-bold">Compras y farmacia</h2>
          <ul className="tarjeta divide-y divide-borde/70">
            {PARTY.shops.map(p => (
              <li key={p.name} className="flex items-center gap-3 p-3.5">
                <Icon3D e={p.icon} size={36} />
                <span className="min-w-0 flex-1">
                  <b className="block leading-tight">{p.name}</b>
                  <span className="mt-0.5 block text-[13px] text-gris">{p.address}</span>
                  {p.note && <span className="block text-[13px] font-semibold text-pino">{p.note}</span>}
                </span>
                <Ext h={mapRoute(`${p.name}, ${p.address}`, home)} label={`Cómo llegar a ${p.name}`}>
                  <Navigation size={18} />
                </Ext>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <Note>
              El 31 de diciembre y el 1 de enero muchos comercios cambian de horario o cierran. Confírmalo en Google
              Maps antes de salir.
            </Note>
          </div>
        </section>
      )}
      {PARTY.clinics.length > 0 && (
        <section className="mt-7 px-5 lg:px-0">
          <h2 className="mb-3 text-[19px] font-bold">Centros sanitarios</h2>
          <ul className="tarjeta divide-y divide-borde/70">
            {PARTY.clinics.map(p => (
              <li key={p.name} className="p-3.5">
                <div className="flex items-center gap-3">
                  <Icon3D e="🏥" size={36} />
                  <span className="min-w-0 flex-1">
                    <b className="block leading-tight">{p.name}</b>
                    <span className="mt-0.5 block text-[13px] text-gris">
                      {[p.sector, p.address].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <Ext h={mapRoute(`${p.name}, ${p.address}`, home, 'driving')} label={`Cómo llegar a ${p.name}`}>
                    <Navigation size={18} />
                  </Ext>
                  <Ext h={tel(p.phone)} label={`Llamar a ${p.name}`} red>
                    <Phone size={18} />
                  </Ext>
                </div>
                <p className="mt-1.5 pl-12 text-[13px]">
                  <b>{p.phone}</b>
                  {p.phoneLabel && ` · ${p.phoneLabel}`}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] text-gris">
            En un centro privado, pregunta por el coste o la cobertura de tu seguro.
          </p>
        </section>
      )}
    </>
  )
}
