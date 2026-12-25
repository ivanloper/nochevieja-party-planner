import type { Metadata } from 'next'
import { Header, Icon3D } from '@/components/ui'
import { MANUAL } from '@/content/manual'
export const metadata: Metadata = { title: 'Manual' }
export default function Manual() {
  return (
    <div className="mx-auto max-w-[680px] pb-16">
      <Header back title="Manual" sub="Cómo funciona todo, paso a paso." />
      <h2 className="mt-8 mb-3 px-5 text-[19px] font-bold lg:px-0">Paso a paso</h2>
      <div className="space-y-3 px-5 lg:px-0">
        {MANUAL.map((m, i) => (
          <details key={m.title} open={i === 0} className="tarjeta group">
            <summary className="flex min-h-16 list-none items-center gap-3.5 px-4 py-3 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
              <Icon3D e={m.icon} size={40} />
              <span className="flex-1">{m.title}</span>
              <span aria-hidden className="text-2xl font-normal text-granate transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <ol className="space-y-3 border-t border-borde px-4 py-4">
              {m.steps.map((s, n) => (
                <li key={s} className="flex gap-3 text-[15px] leading-relaxed">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-granate text-[13px] font-bold text-white">
                    {n + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
          </details>
        ))}
      </div>
    </div>
  )
}
