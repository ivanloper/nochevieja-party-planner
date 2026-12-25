import { expect, test } from '@playwright/test'
import { addPeople, create, inviteCode, join } from './util'

// En Android, una pestaña o ventana congelada en segundo plano puede quedarse con el turno de sincronizar.
test('otra ventana que no suelta el turno no deja este móvil sin ver a los nuevos', async ({ page, browser }) => {
  test.setTimeout(120_000)
  await create(page, 'Tomás')
  await addPeople(page, ['Nico'])
  const code = await inviteCode(page, 'Nico')

  const congelada = await page.context().newPage()
  await congelada.goto('/manifest.webmanifest') // mismo origen, sin la app: como una pestaña congelada
  await congelada.evaluate(
    () =>
      new Promise<void>(
        listo => void navigator.locks.request('nochevieja-sync', () => (listo(), new Promise(() => {}))),
      ),
  )
  await page.bringToFront()
  await page.goto('/participantes/')

  const lucas = await join(browser, code, 'Nico')
  await expect(page.getByRole('link', { name: /Nico/ })).toBeVisible({ timeout: 45_000 })
  await lucas.context.close()
})
