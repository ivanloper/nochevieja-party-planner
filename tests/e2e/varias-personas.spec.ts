// Se van apuntando una a una: todas las pantallas abiertas tienen que verlas sin recargar.
import { expect, test, type Browser, type Page } from '@playwright/test'
import { create, watch } from './util'

const planOf = (p: Page) =>
  p.evaluate(
    () =>
      new Promise<string>(res => {
        const o = indexedDB.open('nochevieja')
        o.onsuccess = () => {
          const g = o.result.transaction('meta').objectStore('meta').get('event')
          g.onsuccess = () => res(g.result.value as string)
        }
      }),
  )
async function signUp(page: Page, plan: string, nick: string) {
  await page.goto('/registro/?plan=' + plan)
  await page.getByLabel('Tu nombre o apodo').fill(nick)
  await page.getByLabel('Contraseña', { exact: true }).fill('uvas-de-oro')
  await page.getByRole('button', { name: 'Apuntarme' }).click()
  await expect(page.getByRole('heading', { name: 'Mi actividad' })).toBeVisible({ timeout: 20_000 })
  await page.goto('/participantes/')
}
async function phone(browser: Browser) {
  const page = await (await browser.newContext()).newPage()
  return { page, errors: watch(page) }
}
const everyoneSees = async (screens: Page[], names: string[]) => {
  for (const [i, p] of screens.entries()) {
    await expect(p.getByRole('heading', { level: 1 }), `pantalla ${i + 1}`).toHaveText(
      `Los ${names.length} participantes`,
      { timeout: 45_000 },
    )
    for (const n of names)
      await expect(p.getByRole('link', { name: new RegExp(n) }), `pantalla ${i + 1}: ${n}`).toHaveCount(1)
  }
}

test('cada persona que entra aparece en todos los móviles, también tras cerrar sesión y volver', async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000)
  await create(page, 'Tomás')
  const plan = await planOf(page)
  await page.goto('/participantes/')
  const names = ['Tomás'],
    screens = [page],
    phones: { page: Page; errors: string[] }[] = []

  for (const nick of ['Nico', 'Sofía', 'Andrés', 'Lucía']) {
    const p = await phone(browser)
    await signUp(p.page, plan, nick)
    phones.push(p)
    screens.push(p.page)
    names.push(nick)
    await everyoneSees(screens, names)
  }

  // En el móvil de Nico se cierra sesión y se apunta otra persona
  const shared = phones[0].page
  const logout = async () => {
    await shared.goto('/ajustes/')
    await shared.getByRole('button', { name: /Cerrar sesión en este móvil/ }).click()
    await shared.getByRole('button', { name: 'Cerrar y borrar de este móvil' }).click()
    await expect(shared).toHaveURL(/bienvenida/, { timeout: 20_000 })
  }
  await logout()
  await signUp(shared, plan, 'Hugo')
  names.push('Hugo')
  await everyoneSees(screens, names)

  // Y Nico vuelve a entrar en ese mismo móvil con su usuario y contraseña
  await logout()
  await shared.goto('/acceder/')
  await shared.getByLabel('Usuario').fill('nico')
  await shared.getByLabel('Contraseña', { exact: true }).fill('uvas-de-oro')
  await shared.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(shared.getByRole('heading', { name: 'Preparamos Nochevieja' })).toBeVisible({ timeout: 20_000 })
  await shared.goto('/participantes/')
  await everyoneSees(screens, names)
  await expect(shared.getByRole('link', { name: /Nico \(tú\)/ })).toBeVisible()

  for (const p of phones) expect(p.errors).toEqual([])
})
