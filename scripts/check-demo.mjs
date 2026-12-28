// Sirve out-demo como lo haría GitHub Pages, recorre las pantallas y juega un poco. Falla si algo no carga.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { executable } from './browser.mjs'

const BASE = process.env.BASE_PATH ?? '/nochevieja-party-planner',
  PORT = 3150,
  root = path.resolve('out-demo'),
  shots = process.env.SHOTS
const type = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  webp: 'image/webp',
  png: 'image/png',
  woff2: 'font/woff2',
  txt: 'text/plain',
  webmanifest: 'application/manifest+json',
  json: 'application/json',
}
const server = http
  .createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0])
    let f = u.startsWith(BASE + '/') ? path.join(root, u.slice(BASE.length)) : ''
    if (f && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
    if (!f || !f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end()
    r.writeHead(200, { 'content-type': type[f.split('.').pop()] ?? 'application/octet-stream' })
    fs.createReadStream(f).pipe(r)
  })
  .listen(PORT)

const browser = await chromium.launch({ executablePath: executable() }),
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'es-ES', hasTouch: true }),
  problems = []
page.on('pageerror', e => problems.push(`${page.url()}: ${e.message}`))
page.on('response', r => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
page.on(
  'request',
  r =>
    !r.url().startsWith(`http://localhost:${PORT}`) &&
    !/^(data|blob):/.test(r.url()) &&
    problems.push('sale fuera: ' + r.url()),
)

const url = p => `http://localhost:${PORT}${BASE}${p}`
const shot = async name => shots && (await page.screenshot({ path: path.join(shots, name + '.png') }))
const images = async where => {
  await page.waitForTimeout(600)
  const broken = await page.evaluate(() =>
    [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.getAttribute('src')),
  )
  if (broken.length) problems.push(`${where}: imágenes rotas ${broken.join(' ')}`)
}
try {
  await page.goto(url('/'))
  await page.getByRole('heading', { name: /Preparamos/ }).waitFor({ timeout: 30_000 })
  await images('inicio')
  await shot('inicio')
  await page.goto(url('/participantes/'))
  await page.getByRole('heading', { name: 'Los 7 participantes' }).waitFor()
  await shot('participantes')
  for (const p of [
    'listas',
    'compra',
    'mi',
    'ideas',
    'juegos',
    'fotos',
    'reloj',
    'menu',
    'mapa',
    'mensajes',
    'votaciones',
    'tickets',
    'ajustes',
    'organizar',
    'avisos',
    'manual',
    'plan',
    'catalogo',
    'buscar',
    'actividad',
  ]) {
    await page.goto(url(`/${p}/`))
    await page.locator('h1').first().waitFor({ timeout: 20_000 })
    await images(p)
  }
  // Jugar un poco: apuntar algo y que siga ahí al volver
  await page.goto(url('/listas/'))
  await page
    .getByRole('link', { name: /Compra de comida/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Añadir producto' }).click()
  const d = page.getByRole('dialog').last()
  const kind = d.getByRole('button', { name: /Quiero \/ necesito/ })
  if (await kind.isVisible()) await kind.click()
  await d.getByLabel('Nombre del producto').fill('Roscón')
  await d.getByRole('button', { name: 'Añadir', exact: true }).click()
  await page.getByRole('dialog').first().waitFor({ state: 'detached' })
  await page.reload()
  await page.getByRole('checkbox', { name: 'Roscón', exact: true }).waitFor()
  await shot('lista')
  // La franja deja volver al principio
  await page.getByRole('button', { name: 'Empezar de cero' }).click()
  await page.getByRole('heading', { name: /Preparamos/ }).waitFor({ timeout: 30_000 })
} catch (e) {
  problems.push(`${page.url()}: ${e.message.split('\n').slice(0, 8).join(' / ')}`)
  await shot('fallo')
} finally {
  await browser.close()
  server.close()
}
console.log(problems.length ? [...new Set(problems)].join('\n') : 'Demo correcta: todo carga y se puede usar')
process.exit(problems.length ? 1 : 0)
