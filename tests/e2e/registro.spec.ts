// Se comparte un enlace: cada persona se apunta sola y vuelve a entrar con su usuario y contraseña.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { ok, root } from '../db/util.mjs'
import { create, watch } from './util'
import { PARTY } from '../../src/party.config'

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
const logout = async (p: Page) => {
  await p.goto('/ajustes/')
  await p.getByRole('button', { name: /Cerrar sesión en este móvil/ }).click()
  await p.getByRole('button', { name: 'Cerrar y borrar de este móvil' }).click()
  await expect(p).toHaveURL(/bienvenida/, { timeout: 20_000 })
}
const enter = async (p: Page, user: string, password: string) => {
  await p.goto('/acceder/')
  await p.getByLabel('Usuario').fill(user)
  await p.getByLabel('Contraseña', { exact: true }).fill(password)
  await p.getByRole('button', { name: 'Entrar', exact: true }).click()
}

test('apuntarse con el enlace, volver a entrar, cambiar la contraseña y cerrar las inscripciones', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000)
  await create(page, 'Tomás')
  const plan = await planOf(page)
  await page.goto('/organizar/')
  // Las pruebas crean muchos planes a la vez: este las abre desde su pantalla
  const signup = page.getByRole('switch', { name: /Admitir nuevas inscripciones/ })
  await expect(signup).toBeChecked()
  await expect
    .poll(async () => ok(await root.from('events').select('open_signup').eq('id', plan).single()).open_signup, {
      timeout: 20_000,
    })
    .toBe(true)

  const context = await browser.newContext(),
    N = await context.newPage(),
    errors = watch(N)
  await N.goto('/bienvenida/?plan=' + plan)
  await N.getByRole('link', { name: 'Apuntarme' }).click()
  await expect(N.getByText(`Quedan ${PARTY.maxGuests - 1} plazas`)).toBeVisible()
  await N.waitForTimeout(600) // termina la animación de entrada antes de medir contrastes
  expect(
    (await new AxeBuilder({ page: N }).analyze()).violations.map(
      v => v.id + ' ' + v.nodes.map(n => n.target).join(' '),
    ),
  ).toEqual([])
  await N.getByLabel('Tu nombre o apodo').fill('Nora López')
  await expect(N.getByText('@nora.lopez')).toBeVisible()
  await N.getByLabel('Contraseña', { exact: true }).fill('123456')
  await N.getByRole('button', { name: 'Apuntarme' }).click()
  await expect(N.getByRole('alert').filter({ hasText: 'contraseña' })).toBeVisible()
  await N.getByLabel('Contraseña', { exact: true }).fill('uvas-de-oro')
  await N.getByRole('button', { name: 'Apuntarme' }).click()
  await expect(N.getByRole('heading', { name: 'Mi actividad' })).toBeVisible({ timeout: 20_000 })
  await N.reload()
  await expect(N.getByRole('heading', { name: 'Mi actividad' })).toBeVisible()
  await page.goto('/organizar/')
  await expect(page.getByTestId('participante').filter({ hasText: '@nora.lopez' })).toContainText('Activo', {
    timeout: 20_000,
  })

  await logout(N)
  await enter(N, 'Nora López', 'mal-escrita')
  await expect(N.getByRole('alert').filter({ hasText: 'no coinciden' })).toBeVisible()
  await enter(N, 'nora.lopez', 'uvas-de-oro')
  await expect(N.getByRole('heading', { name: 'Preparamos Nochevieja' })).toBeVisible({ timeout: 20_000 })

  await N.goto('/ajustes/?v=seguridad')
  await N.getByLabel('Contraseña nueva').fill('cava-helado')
  await N.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await expect(N.getByText('Contraseña guardada')).toBeVisible()
  await logout(N)
  await enter(N, 'nora.lopez', 'cava-helado')
  await expect(N.getByRole('heading', { name: 'Preparamos Nochevieja' })).toBeVisible({ timeout: 20_000 })

  // Quien organiza pone la suya en Ajustes
  await page.goto('/ajustes/?v=seguridad')
  await page.getByLabel('Contraseña nueva').fill('jefa-de-fiesta')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByText('Contraseña guardada')).toBeVisible()

  await page.goto('/organizar/')
  await signup.click()
  await expect(signup).not.toBeChecked()
  await expect
    .poll(async () => ok(await root.from('events').select('open_signup').eq('id', plan).single()).open_signup, {
      timeout: 20_000,
    })
    .toBe(false)
  const late = await (await browser.newContext()).newPage()
  await late.goto('/registro/?plan=' + plan)
  await expect(late.getByText('Las inscripciones están cerradas')).toBeVisible()
  expect(errors).toEqual([])
})
