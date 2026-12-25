// Regenera public/bola.webp:  node scripts/render-hero.mjs
import { chromium } from '@playwright/test'
import http from 'node:http'
import fs from 'node:fs'
import sharp from 'sharp'
import { executable } from './browser.mjs'
const mime = { html: 'text/html', js: 'text/javascript', webp: 'image/webp' }
const s = http
  .createServer((q, r) => {
    const f = '.' + decodeURIComponent(q.url.split('?')[0])
    fs.readFile(f, (e, d) => {
      r.writeHead(e ? 404 : 200, { 'content-type': mime[f.split('.').pop()] ?? 'application/octet-stream' })
      r.end(d)
    })
  })
  .listen(3999)
const b = await chromium.launch({
  executablePath: executable(),
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const p = await b.newPage({ viewport: { width: 1000, height: 1250 } })
p.on('console', m => m.type() === 'error' && console.log(m.text()))
p.on('pageerror', e => console.log('ERR', e.message))
await p.goto('http://localhost:3999/scripts/hero.html')
await p.waitForFunction(() => document.title === 'listo', null, { timeout: 55000 })
const png = await p.screenshot({ omitBackground: true })
await sharp(png).webp({ quality: 88, alphaQuality: 95 }).toFile('public/bola.webp')
for (const q of ['guirnalda', 'muerdago']) {
  await p.setViewportSize(q === 'guirnalda' ? { width: 1800, height: 230 } : { width: 600, height: 600 })
  await p.goto('http://localhost:3999/scripts/decor.html?q=' + q)
  await p.waitForFunction(() => document.title === 'listo', null, { timeout: 55000 })
  let im = sharp(await p.screenshot({ omitBackground: true }))
  if (q === 'guirnalda') im = im.extract({ left: 600, top: 0, width: 600, height: 230 }) // un periodo exacto: se repite sin costuras
  await im.webp({ quality: 88 }).toFile(`public/${q}.webp`)
}
// Complementos para las fotos
fs.mkdirSync('public/disfraz', { recursive: true })
await p.setViewportSize({ width: 800, height: 800 })
for (const q of ['gorro', 'elfo', 'astas', 'nariz', 'gafas', 'barba']) {
  await p.goto('http://localhost:3999/scripts/props.html?q=' + q)
  await p.waitForFunction(() => document.title === 'listo', null, { timeout: 55000 })
  await sharp(await p.screenshot({ omitBackground: true }))
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 5 })
    .resize(500, 500, { fit: 'inside' })
    .webp({ quality: 88 })
    .toFile(`public/disfraz/${q}.webp`)
}
// Iconos de la aplicación
const bg = n =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}"><defs><radialGradient id="g" cx=".5" cy=".38" r=".8"><stop offset="0" stop-color="#f7f4ed"/><stop offset="1" stop-color="#d9cdb8"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  )
const crop = await sharp(png).extract({ left: 90, top: 60, width: 820, height: 1160 }).png().toBuffer()
for (const [name, n, k] of [
  ['icon-512', 512, 0.92],
  ['icon-192', 192, 0.92],
  ['maskable-512', 512, 0.72],
  ['apple-touch-icon', 180, 0.88],
  ['favicon-48', 48, 0.98],
])
  await sharp(bg(n))
    .composite([
      {
        input: await sharp(crop)
          .resize({ height: Math.round(n * k) })
          .toBuffer(),
        gravity: 'center',
      },
    ])
    .png({ palette: n > 100 })
    .toFile(`public/${name}.png`)
if (process.env.PREVIEW)
  await sharp({ create: { width: 1300, height: 950, channels: 3, background: '#f7f4ed' } })
    .composite([
      { input: await sharp(png).resize(560).toBuffer(), left: 0, top: 240 },
      { input: 'public/guirnalda.webp', left: 0, top: 0 },
      { input: 'public/guirnalda.webp', left: 600, top: 0 },
      { input: await sharp('public/muerdago.webp').resize(420).toBuffer(), left: 580, top: 260 },
      { input: await sharp('public/icon-512.png').resize(240).toBuffer(), left: 1030, top: 260 },
      { input: await sharp('public/maskable-512.png').resize(240).toBuffer(), left: 1030, top: 520 },
    ])
    .jpeg()
    .toFile(process.env.PREVIEW)
await b.close()
s.close()
console.log(fs.statSync('public/bola.webp').size)
