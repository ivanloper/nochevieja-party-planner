import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { create } from './util'
const PAGES = [
  '/',
  '/listas/',
  '/compra/',
  '/tickets/',
  '/ideas/',
  '/ideas/?t=looks',
  '/ideas/?t=musica',
  '/ideas/receta/?k=gambas-al-ajillo',
  '/menu/',
  '/mapa/',
  '/alojamiento/',
  '/plan/',
  '/juegos/',
  '/fotos/',
  '/mensajes/',
  '/ajustes/',
  '/manual/',
  '/catalogo/',
  '/compra/?v=comprar',
  '/compra/?v=comprado',
  '/acceder/',
  '/buscar/',
  '/categoria/?c=comida',
  '/mi/',
  '/participantes/',
  '/organizar/',
  '/votaciones/',
  '/actividad/',
  '/bienvenida/',
  '/unirse/',
  '/entrar/',
]
test('sin fallos de accesibilidad ni desbordes en móvil estrecho y escritorio', async ({ page }) => {
  test.setTimeout(240_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await create(page, 'Marta')
  const bad: string[] = []
  for (const u of PAGES) {
    await page.goto(u)
    await page.locator('h1').first().waitFor()
    await page.waitForTimeout(150)
    for (const w of [320, 1280]) {
      await page.setViewportSize({ width: w, height: 800 })
      const s = await page.evaluate(() => document.documentElement.scrollWidth)
      if (s > w) bad.push(`${u} desborda a ${w}: ${s}`)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    for (const v of r.violations)
      bad.push(
        `${u} ${v.id}: ${v.nodes
          .slice(0, 3)
          .map(n => n.target + ' ' + (n.any[0]?.message ?? '').slice(0, 140))
          .join(' | ')}`,
      )
  }
  expect(bad).toEqual([])
})
