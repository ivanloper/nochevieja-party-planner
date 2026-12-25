// Genera con la escena 3D de la propia app la portada del repositorio, las imágenes fijas y los iconos.
// Uso: npm run render            todo
//      npm run render -- hero    solo una parte: hero, gif, posters, icons
// Necesita una tarjeta gráfica normalita y, para el GIF, ffmpeg.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
import { lab } from './render/lab.mjs'

// Duración del ciclo: la misma que LOOP en src/components/midnight/scene.ts
const LOOP = 6
const parts = process.argv.slice(2)
const wants = p => !parts.length || parts.includes(p)
const HERE = 'docs/assets'
fs.mkdirSync(HERE, { recursive: true })
fs.mkdirSync('public/noche', { recursive: true })
const TIME = { hours: 11, minutes: 57, seconds: 38 }
const MOMENT = 3.1
const font = fs
  .readFileSync('node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-opsz-normal.woff2')
  .toString('base64')

/** Título de la portada. `u` es el ancho dividido entre 1280. */
const title = u => `<style>
@font-face{font-family:Bodoni;src:url(data:font/woff2;base64,${font});font-weight:400 900}
.v{position:absolute;inset:0;background:radial-gradient(90% 120% at 12% 42%,rgb(8 13 28/.72),rgb(8 13 28/0) 62%)}
.t{position:absolute;left:${72 * u}px;top:${118 * u}px;font-family:Bodoni;color:#fff8ec}
.t h1{font-size:${106 * u}px;line-height:.98;font-weight:560;font-variation-settings:"opsz" 30;letter-spacing:-.025em;background:linear-gradient(174deg,#fffaf0 18%,#f3d9a0 62%,#d9b66f 92%);-webkit-background-clip:text;color:transparent;padding-bottom:${12 * u}px;margin-left:${-4 * u}px}
.t h2{font-size:${42 * u}px;line-height:1.15;font-weight:500;font-variation-settings:"opsz" 18;margin-top:${4 * u}px;letter-spacing:-.01em}
</style><div class="v"></div><div class="t"><h1>Nochevieja</h1><h2>Shared Party Planner</h2></div>`

if (wants('hero')) {
  const l = await lab({ width: 2560, height: 1280, layout: 'cover', detail: 1, bloom: 0.32, overlay: title(2) })
  await l.frame(MOMENT, TIME, 256, 0.03)
  const png = await l.shoot()
  await l.close()
  await sharp(png).resize(1920).webp({ quality: 88 }).toFile(`${HERE}/hero.webp`)
  await sharp(png).resize(1280).png({ palette: true, quality: 92, dither: 1 }).toFile(`${HERE}/social-preview.png`)
}

if (wants('gif')) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'portada-'))
  const fps = 10
  const l = await lab({ width: 1280, height: 640, layout: 'cover', detail: 1, bloom: 0.32, overlay: title(1) })
  for (let i = 0; i < LOOP * fps; i++) {
    await l.frame(i / fps, { ...TIME, seconds: 38 + i / fps }, 24, 0.03, 1 / 24)
    await l.shoot({ path: path.join(tmp, String(i).padStart(3, '0') + '.png') })
  }
  await l.close()
  const filter =
    'scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle'
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-framerate',
    String(fps),
    '-i',
    path.join(tmp, '%03d.png'),
    '-vf',
    filter,
    `${HERE}/hero.gif`,
  ])
  fs.rmSync(tmp, { recursive: true })
}

if (wants('posters'))
  for (const [layout, width, height, out] of [
    ['card', 1240, 420, 1240],
    ['portrait', 900, 1600, 900],
  ]) {
    const l = await lab({ width, height, layout, detail: 1, bloom: 0.32 })
    await l.frame(MOMENT, TIME, 128, 0.03)
    await sharp(await l.shoot())
      .resize(out)
      .webp({ quality: 80 })
      .toFile(`public/noche/${layout}.webp`)
    await l.close()
  }

if (wants('icons')) {
  const still = async (object, zoom) => {
    const l = await lab({ width: 1024, height: 1024, layout: 'cover', detail: 1, bloom: 0.12, object, zoom })
    await l.frame(0, { hours: 11, minutes: 57, seconds: 15 }, 128, 0.01)
    const png = await l.shoot()
    await l.close()
    return png
  }
  const face = await still('clock', 1.06)
  for (const [name, n] of [
    ['icon-512', 512],
    ['icon-192', 192],
    ['apple-touch-icon', 180],
    ['favicon-48', 48],
  ])
    await sharp(face)
      .resize(n)
      .png({ palette: n > 100 })
      .toFile(`public/${name}.png`)
  await sharp(await still('clock', 0.78))
    .resize(512)
    .png({ palette: true })
    .toFile('public/maskable-512.png')
  const round = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" rx="54"/></svg>',
  )
  for (const [name, object, zoom] of [
    ['clock', 'clock', 0.86],
    ['bauble', 'bauble', 1],
    ['star', 'star', 1],
    ['fir', 'fir', 0.98],
  ])
    await sharp(await still(object, zoom))
      .resize(240)
      .composite([{ input: round, blend: 'dest-in' }])
      .webp({ quality: 88 })
      .toFile(`${HERE}/icon-${name}.webp`)
}
for (const d of [HERE, 'public/noche'])
  for (const f of fs.readdirSync(d))
    console.log(`${d}/${f}`, Math.round(fs.statSync(path.join(d, f)).size / 1024) + ' KB')
