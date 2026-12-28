// Compila la demo para GitHub Pages: sin servidor y servida desde una subcarpeta.
// Uso: node scripts/build-demo.mjs   →  out-demo/
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { flattenPages } from './flatten-pages.mjs'

const BASE = process.env.BASE_PATH ?? '/nochevieja-party-planner'
const OUT = 'out-demo'
const env = {
  ...process.env,
  OUT_DIR: OUT,
  BASE_PATH: BASE,
  NEXT_PUBLIC_BASE_PATH: BASE,
  NEXT_PUBLIC_DEMO: '1',
  // Vacías a propósito: la demo no puede hablar con ningún servidor, haya lo que haya en .env
  NEXT_PUBLIC_SUPABASE_URL: '',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
}
execFileSync(process.execPath, ['scripts/copy-assets.mjs'], { stdio: 'inherit', env })
execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { stdio: 'inherit', env })

flattenPages(OUT)
// Next antepone la subcarpeta a sus enlaces, pero no a las rutas escritas a mano hacia public/
const PUBLIC =
  /(?<=["'`(=])\/(?=bola\.webp|guirnalda\.webp|muerdago\.webp|manifest\.webmanifest|icon-|apple-touch-icon|favicon-|maskable-|(?:icons|disfraz|noche)\/|fotos\/[^"'`?#)\s]|ocr(?=["'`/])|bienvenida\/(?=["'`]))/g
let changed = 0
for (const file of fs.readdirSync(OUT, { recursive: true })) {
  const f = path.join(OUT, String(file))
  if (!/\.(html|js|css|txt|webmanifest)$/.test(f) || f.includes(`${path.sep}ocr${path.sep}`)) continue
  const before = fs.readFileSync(f, 'utf8'),
    after = before.replace(PUBLIC, `${BASE}/`)
  if (after !== before) {
    fs.writeFileSync(f, after)
    changed++
  }
}
// Sin esto, GitHub Pages ignora las carpetas que empiezan por _
fs.writeFileSync(path.join(OUT, '.nojekyll'), '')
console.log(`Demo en ${OUT}/ (${BASE}): ${changed} archivos con rutas ajustadas`)
