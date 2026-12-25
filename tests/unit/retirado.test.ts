import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const files = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? files(join(d, f.name)) : [join(d, f.name)]))
describe('funciones retiradas', () => {
  it('ni «No lo hay» ni «Cancelar esta petición» quedan en la aplicación', () => {
    const found = files('src').filter(f =>
      /no lo hay|cancelar esta petici[oó]n|volver a pedirlo|volver a buscarlo/i.test(readFileSync(f, 'utf8')),
    )
    expect(found).toEqual([])
  })
})
