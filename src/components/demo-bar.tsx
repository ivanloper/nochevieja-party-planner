'use client'
import { resetDemo } from '@/lib/demo'

/** Para que nadie confunda la demo con una fiesta de verdad. */
export function DemoBar() {
  return (
    <aside
      aria-label="Demo"
      className="no-imprimir flex flex-wrap items-center justify-center gap-x-4 bg-[#10152d] px-4 py-1 text-center text-[13px] text-white"
    >
      <span>Demo · datos inventados</span>
      <span className="flex gap-4 font-bold text-[#f3cf8f]">
        <button type="button" className="min-h-11" onClick={() => void resetDemo()}>
          Empezar de cero
        </button>
        <a className="flex min-h-11 items-center" href="https://github.com/ivanloper/nochevieja-party-planner">
          Ver el código
        </a>
      </span>
    </aside>
  )
}
