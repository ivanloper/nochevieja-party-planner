import { expect, test } from '@playwright/test'
import { addItem, box, create, openList } from './util'
import { TARGET } from '../../src/lib/time'
import { NEW_YEAR, OLD_YEAR, PARTY } from '../../src/party.config'
test('instalable y utilizable sin conexión, sin perder datos al cerrar', async ({ page, context }) => {
  await create(page, 'Eva')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const m = await page.evaluate(() => fetch('/manifest.webmanifest').then(r => r.json()))
  expect([m.name, m.short_name, m.display]).toEqual([PARTY.name, PARTY.shortName, 'standalone'])
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Preparamos Nochevieja' })).toBeVisible()
  await openList(page, 'Compra de comida')
  await addItem(page, 'Langosta')
  await page.close()
  const p2 = await context.newPage()
  await openList(p2, 'Compra de comida')
  await expect(box(p2, 'Langosta')).toBeVisible()
  for (const u of ['/ideas/receta/?k=gambas-al-ajillo', '/juegos/', '/mapa/', '/manual/']) {
    await p2.goto(u)
    await expect(p2.locator('h1')).toBeVisible()
  }
  await p2.goto('/ideas/')
  expect(
    await p2
      .locator('img[src="/fotos/gambas.webp"]')
      .evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth)),
  ).toBeGreaterThan(100)
})
test('aviso de las 23:50, campanadas y feliz año', async ({ page }) => {
  await page.route('**/manifest.webmanifest?hora=*', r => r.abort()) // la app corrige el reloj con el servidor: aquí se simula
  await create(page, 'Eva')
  await page.goto('/ajustes/')
  await page.getByRole('button', { name: /Aviso de medianoche/ }).click()
  await expect(page.getByText('23:50').first()).toBeVisible()
  await page.getByRole('switch', { name: /Activar el aviso/ }).click()
  await page.clock.install({ time: new Date(TARGET - 605_000) })
  await page.goto('/')
  await expect(page.getByRole('timer')).toContainText('10')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await page.clock.runFor(7000)
  await expect(page.getByRole('alertdialog')).toContainText(`¡Últimos diez minutos de ${OLD_YEAR}!`)
  await expect(page.getByRole('alertdialog').getByRole('timer')).toHaveText(/09:5\d/)
  await page.clock.setSystemTime(new Date(TARGET + 5_000))
  await page.clock.runFor(1000)
  await expect(page.getByRole('alertdialog')).toContainText(`¡Feliz ${NEW_YEAR}! 🥂`)
  await expect(page.getByText(/Campanada \d+ de 12/)).toBeVisible()
  await page.getByRole('button', { name: 'Volver a la app' }).click()
  await expect(page.getByLabel('Cuenta atrás hasta las campanadas')).toContainText(`¡Feliz ${NEW_YEAR}!`)
})
