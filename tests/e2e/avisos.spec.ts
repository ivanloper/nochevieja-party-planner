// Alguien se apunta o añade algo: quien organiza lo ve sin recargar, con su aviso y su enlace.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { ok, root } from '../db/util.mjs'
import { add, create, watch } from './util'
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
const axe = async (p: Page) => {
  await p.waitForTimeout(600)
  expect(
    (await new AxeBuilder({ page: p }).analyze()).violations.map(
      v => v.id + ' ' + v.nodes.map(n => n.target).join(' '),
    ),
  ).toEqual([])
}

test('la incorporación y lo que se añade llegan a quien organiza, con aviso, contador y enlace', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000)
  const errors = watch(page)
  await create(page, 'Tomás')
  const plan = await planOf(page)
  await expect
    .poll(async () => ok(await root.from('events').select('id').eq('id', plan)).length, { timeout: 20_000 })
    .toBe(1)
  await page.goto('/participantes/')
  await expect(page.getByRole('heading', { name: 'Los participantes' })).toBeVisible()
  await expect(page.getByText('1 de 20 plazas')).toBeVisible()

  const context = await browser.newContext(),
    N = await context.newPage(),
    theirs = watch(N)
  await N.goto('/registro/?plan=' + plan)
  await N.getByLabel('Tu nombre o apodo').fill('Adrián')
  await N.getByLabel('Contraseña', { exact: true }).fill('uvas-de-oro')
  await N.getByRole('button', { name: 'Apuntarme' }).click()
  await expect(N.getByRole('heading', { name: 'Mi actividad' })).toBeVisible({ timeout: 20_000 })

  // La pantalla abierta se actualiza sola
  await expect(page.getByRole('heading', { name: 'Los 2 participantes' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('2 de 20 plazas')).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Adrián.*Quiere 0 · Lleva 0.*0 aportaciones.*Sin apuntar nada/s }),
  ).toBeVisible()
  await expect(page.getByText(`🎉 Adrián se ha unido a ${PARTY.name}`)).toBeVisible()

  await page.goto('/')
  const bell = page.getByRole('link', { name: 'Avisos: 1 sin leer' })
  await expect(bell).toBeVisible({ timeout: 20_000 })
  await bell.click()
  await expect(page.getByRole('heading', { name: 'Avisos', level: 1 })).toBeVisible()
  await axe(page)
  await page.getByRole('button', { name: /Adrián se ha unido/ }).click()
  await expect(page).toHaveURL(/participantes/)
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Avisos', exact: true }).first()).toBeVisible()

  await N.goto('/mi/')
  await add(N, 'Quiero / necesito', 'Turrón de Jijona')
  await page.goto('/avisos/')
  await expect(page.getByRole('button', { name: /Adrián ha añadido Turrón de Jijona/ })).toBeVisible({
    timeout: 25_000,
  })
  await page.getByRole('button', { name: 'Marcar todas como leídas' }).click()
  await expect(page.getByText('Estás al día')).toBeVisible()

  await page.goto('/ajustes/notificaciones/')
  const box = page.getByRole('checkbox', { name: 'Nuevos productos y pedidos: en el móvil' })
  await expect(box).toBeChecked()
  await box.uncheck()
  await expect
    .poll(
      async () =>
        ok(
          await root.from('notification_preferences').select('push').eq('event_id', plan).eq('category', 'productos'),
        )[0]?.push,
    )
    .toBe(false)
  await page.reload()
  await expect(box).not.toBeChecked()
  await page.getByRole('button', { name: '1 hora' }).click()
  await expect(page.getByText(/En silencio hasta las/)).toBeVisible()
  await axe(page)

  await page.goto('/organizar/')
  await expect(page.getByTestId('participante').filter({ hasText: '@adrian' })).toContainText('Activo', {
    timeout: 20_000,
  })
  await expect(page.getByRole('region', { name: 'Incidencias de acceso' })).toBeVisible()
  await axe(page)
  expect([...errors, ...theirs]).toEqual([])
})

test('un aviso que llega al móvil se muestra con su texto y su destino', async ({ page, context }) => {
  await context.grantPermissions(['notifications'], { origin: 'http://localhost:3127' })
  const cdp = await context.newCDPSession(page)
  let registration = ''
  cdp.on('ServiceWorker.workerRegistrationUpdated', e => {
    registration = e.registrations.find(r => !r.isDeleted)?.registrationId ?? registration
  })
  await cdp.send('ServiceWorker.enable')
  await page.goto('/bienvenida/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => registration).not.toBe('')
  await cdp.send('ServiceWorker.deliverPushMessage', {
    origin: 'http://localhost:3127',
    registrationId: registration,
    data: JSON.stringify({
      title: '¡Nuevo participante! 🎉',
      body: `Adrián se ha unido a ${PARTY.name}`,
      url: '/participantes/',
      tag: 'x',
    }),
  })
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await (await navigator.serviceWorker.ready).getNotifications()).map(n =>
          [n.title, n.body, n.data.url].join('|'),
        ),
      ),
    )
    .toEqual([`¡Nuevo participante! 🎉|Adrián se ha unido a ${PARTY.name}|/participantes/`])
})
