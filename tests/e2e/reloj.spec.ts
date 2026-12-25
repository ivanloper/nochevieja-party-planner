import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { NEW_YEAR } from '../../src/party.config'
import { create, watch } from './util'

test('el reloj 3D arranca, no estorba y se puede ensayar la medianoche', async ({ page }) => {
  const errors = watch(page)
  await create(page, 'Tomás')
  const card = page.getByRole('region', { name: 'Cuenta atrás hasta las campanadas' })
  await expect(card.locator('canvas')).toBeVisible({ timeout: 20_000 })
  await card.getByRole('link', { name: 'Ver el reloj a pantalla completa' }).click()
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 })
  expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id)).toEqual([])
  await page.getByRole('button', { name: 'Ensayar las campanadas' }).click()
  await expect(page.getByText(`¡Feliz ${NEW_YEAR}!`)).toBeVisible({ timeout: 20_000 })
  await page.getByRole('link', { name: 'Cerrar el reloj' }).click()
  await expect(page.getByRole('heading', { name: 'Preparamos Nochevieja' })).toBeVisible()
  expect(errors).toEqual([])
})

test('con movimiento reducido no se descarga la escena: queda la imagen fija', async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage()
  await create(page, 'Tomás')
  const card = page.getByRole('region', { name: 'Cuenta atrás hasta las campanadas' })
  await expect(card.locator('img')).toBeVisible()
  await page.waitForTimeout(2500)
  await expect(page.locator('canvas')).toHaveCount(0)
})
