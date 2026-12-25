// Copia los iconos 3D usados (Microsoft Fluent Emoji, MIT) y el lector de tickets (Tesseract, Apache-2.0) a /public
import fs from 'node:fs'
import path from 'node:path'
const src = fs.readFileSync('src/lib/icons.ts', 'utf8')
const extra = ['src/content', 'src/app', 'src/components']
  .flatMap(d =>
    fs
      .readdirSync(d, { recursive: true })
      .filter(f => /\.tsx?$/.test(f))
      .map(f => fs.readFileSync(path.join(d, f), 'utf8')),
  )
  .join('')
const seg = new Intl.Segmenter('es', { granularity: 'grapheme' })
const emojis = new Set(
  [...seg.segment(src + extra)]
    .map(s => s.segment)
    .filter(s => /\p{Extended_Pictographic}/u.test(s) && !/^[a-z0-9]/i.test(s)),
)
const dir = 'node_modules/@lobehub/fluent-emoji-3d/assets'
const have = new Set(fs.readdirSync(dir))
fs.mkdirSync('public/icons', { recursive: true })
const missing = []
let n = 0
for (const e of emojis) {
  const cp = [...e].map(c => c.codePointAt(0).toString(16))
  const out = 'public/icons/' + cp.join('-') + '.webp'
  const bare = cp.filter(c => c !== 'fe0f')
  const cand = [cp, bare, [bare[0], 'fe0f', ...bare.slice(1)], [...bare, 'fe0f']]
    .map(a => a.join('-') + '.webp')
    .find(f => have.has(f))
  if (cand) {
    fs.copyFileSync(path.join(dir, cand), out)
    n++
  } else missing.push(e)
}
console.log('iconos', n, 'sin 3D:', missing.join(' ') || 'ninguno')
fs.mkdirSync('public/ocr', { recursive: true })
fs.copyFileSync('node_modules/tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js')
for (const f of fs
  .readdirSync('node_modules/tesseract.js-core')
  .filter(f => /^tesseract-core.*lstm.*\.(js|wasm)$/.test(f)))
  fs.copyFileSync('node_modules/tesseract.js-core/' + f, 'public/ocr/' + f)
fs.copyFileSync(
  'node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz',
  'public/ocr/spa.traineddata.gz',
)
