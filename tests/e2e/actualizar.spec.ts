// Publicar una versión nueva: la app abierta la carga sola, pero nunca encima de algo a medio escribir.
import { spawn, type ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Cada prueba sirve su propia copia de la web, para poder «publicar» sin molestar a las demás
let server: ChildProcess, dir: string, url: string
test.beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sitio-'))
  fs.cpSync('out-test', dir, { recursive: true })
  const port = String(3140 + test.info().parallelIndex)
  url = 'http://localhost:' + port
  server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: port, OUT_DIR: dir } })
  await new Promise(r => server.stdout!.once('data', r))
})
test.afterEach(() => {
  server.kill()
  fs.rmSync(dir, { recursive: true, force: true })
})

const publish = () => {
  const f = path.join(dir, 'sw.js')
  fs.writeFileSync(
    f,
    fs.readFileSync(f, 'utf8').replace(/VERSION = '([^']+)'/, (_, v) => `VERSION = '${v}-nueva'`),
  )
}
/** Una pantalla ya servida por la app instalada, marcada para saber si después se ha recargado. */
const open = async (p: Page, route: string) => {
  await p.goto(url + route)
  await p.evaluate(() => navigator.serviceWorker.ready)
  await p.reload()
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  await p.waitForTimeout(500)
  await p.evaluate(() => {
    ;(window as unknown as { antes?: boolean }).antes = true
  })
}
/** Como al volver a la app desde otra cosa. */
const comeBack = (p: Page) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
const untouched = (p: Page) => p.evaluate(() => (window as unknown as { antes?: boolean }).antes === true)
const reloaded = (p: Page) =>
  expect
    .poll(
      () =>
        untouched(p).then(
          x => !x,
          () => false,
        ),
      { timeout: 30_000 },
    )
    .toBe(true)
const versions = (p: Page) => p.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('app-')))

test('la versión nueva se carga sola al volver a la app, sin tocar nada', async ({ page }) => {
  await open(page, '/bienvenida/')
  publish()
  await comeBack(page)
  await reloaded(page)
  await expect.poll(() => versions(page)).toEqual([expect.stringMatching(/-nueva$/)])
  await expect(page.getByRole('button', { name: /Actualizar/ })).toHaveCount(0)
})

test('con algo a medio escribir espera, aunque otra ventana ya se haya actualizado', async ({ page, context }) => {
  await open(page, '/acceder/')
  await page.getByLabel('Usuario').fill('nico')
  const idle = await context.newPage()
  await open(idle, '/bienvenida/')
  publish()
  await comeBack(idle)
  await reloaded(idle)
  await page.waitForTimeout(5000)
  expect(await untouched(page)).toBe(true)
  await expect(page.getByLabel('Usuario')).toHaveValue('nico')
  await expect(page.getByRole('button', { name: /Actualizar/ })).toBeVisible()
  // Al salir de esa pantalla ya no hay nada que perder
  await page.getByRole('link', { name: 'Volver' }).click()
  await reloaded(page)
})

test('con una ventana abierta (una hoja, la cámara, las campanadas) no recarga hasta que se cierra', async ({
  page,
}) => {
  await open(page, '/bienvenida/')
  await page.evaluate(() => {
    const d = document.createElement('dialog')
    d.textContent = 'Abierta'
    document.body.append(d)
    d.showModal()
  })
  publish()
  await comeBack(page)
  await expect
    .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), {
      timeout: 30_000,
    })
    .toBe(true)
  await page.waitForTimeout(5000)
  expect(await untouched(page)).toBe(true)
  await page.evaluate(() => document.querySelector('dialog')!.close())
  await reloaded(page)
})
