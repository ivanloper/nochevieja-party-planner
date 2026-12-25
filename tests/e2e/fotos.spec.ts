import { devices, expect, test } from '@playwright/test'
import { addPeople, create, inviteCode, join } from './util'

const { defaultBrowserType: _, ...movil } = devices['Pixel 7']
test.use(movil)

test('una foto guardada en un móvil se ve en el álbum de las demás personas', async ({ page, browser }, info) => {
  test.setTimeout(100_000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  page.on('response', r => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
  await create(page, 'Tomás')
  await addPeople(page, ['Nico'])
  const lucas = await join(browser, await inviteCode(page, 'Nico'), 'Nico')

  await page.goto('/')
  await page.getByRole('link', { name: /Fotos navideñas/ }).click()
  await page.getByRole('button', { name: 'Hacer foto' }).click()
  const d = page.getByRole('dialog', { name: 'Cámara navideña' })
  await page.waitForFunction(() => (document.querySelector('video')?.videoWidth ?? 0) > 0)
  await page.screenshot({ path: info.outputPath('1-camara.png') })
  await d.getByRole('button', { name: 'Hacer foto' }).tap()
  await expect(d.getByAltText('Foto hecha')).toBeVisible()
  await d.getByRole('button', { name: 'Disfraz' }).tap()
  await d.getByRole('button', { name: 'Añadir Gorro de Papá Noel' }).tap()
  await page.screenshot({ path: info.outputPath('2-gorro.png') })
  await d.getByRole('button', { name: 'Listo' }).tap()
  await d.getByRole('button', { name: 'Guardar' }).tap()
  await expect(page.getByText('Guardada en el álbum del grupo')).toBeVisible()
  await d.getByRole('button', { name: 'Cerrar cámara' }).tap()
  await page.screenshot({ path: info.outputPath('3-album.png') })

  await lucas.page.goto('/fotos/')
  const foto = lucas.page.getByRole('button', { name: /^Ver foto/ }).locator('img')
  await expect(foto).toBeVisible({ timeout: 30_000 })
  expect(await foto.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0)
  expect(errors).toEqual([])
  await lucas.context.close()
})

// La pantalla /fotos/ comparte carpeta con las imágenes: si se guarda como una imagen más, no se renueva nunca y,
// tras publicar una versión, se queda para siempre en «Encendiendo las luces…».
test('una versión guardada antes no deja la pantalla de fotos congelada', async ({ page }) => {
  await page.goto('/manifest.webmanifest')
  await page.evaluate(async () => {
    const c = await caches.open('medios')
    await c.put('/fotos/', new Response('<h1>versión vieja</h1>', { headers: { 'content-type': 'text/html' } }))
  })
  await page.goto('/bienvenida/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30_000 })
  const guardado = await page.evaluate(async () =>
    (await (await caches.open('medios')).keys()).map(r => new URL(r.url).pathname),
  )
  expect(guardado.filter(p => !/\.(webp|png|jpg)$/.test(p) && !p.startsWith('/_next/static/'))).toEqual([])
  await page.goto('/fotos/')
  await expect(page.getByRole('heading', { name: 'versión vieja' })).toHaveCount(0)
})
