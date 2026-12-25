import { expect, test } from '@playwright/test'
import { PARTY } from '../../src/party.config'
import { watch } from './util'

test('el manual se lee sin haber entrado y dice cuántas plazas hay', async ({ page }) => {
  const errors = watch(page)
  await page.goto('/manual/')
  await expect(page.getByRole('heading', { name: 'Paso a paso' })).toBeVisible()
  await expect(page.getByText(`Hay ${PARTY.maxGuests} plazas`, { exact: false })).toBeVisible()
  expect(errors).toEqual([])
})
