// Crea out/sw.js con la lista exacta de archivos de esta versión.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { flattenPages } from './flatten-pages.mjs'
const OUT = process.env.OUT_DIR ?? 'out'
flattenPages(OUT)
const files = []
const walk = d => {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name)
    if (f.isDirectory()) walk(p)
    else files.push(p)
  }
}
walk(OUT)
const h = createHash('sha256'),
  core = [],
  extra = []
for (const f of files.sort()) {
  let u = '/' + path.relative(OUT, f).replaceAll('\\', '/')
  if (/^\/(ocr\/|_headers|_redirects|sw\.js|robots\.txt)|\.map$/.test(u) || u.startsWith('/_not-found')) continue
  if (u.endsWith('/index.html')) u = u.slice(0, -10)
  // Solo las imágenes: /fotos/ es además una pantalla, y guardada como imagen no se renovaría nunca
  if (/^\/(icons|fotos|disfraz)\/.+\.(webp|png|jpg)$/.test(u)) {
    extra.push(u)
    continue
  }
  h.update(u).update(fs.readFileSync(f))
  core.push(u)
}
const sw = fs
  .readFileSync('scripts/sw.template.js', 'utf8')
  .replace('__VERSION__', h.digest('hex').slice(0, 12))
  .replace('__CORE__', () => JSON.stringify(core))
  .replace('__EXTRA__', () => JSON.stringify(extra))
fs.writeFileSync(path.join(OUT, 'sw.js'), sw)
console.log(
  `sw.js: ${core.length} archivos de la app y ${extra.length} imágenes en ${OUT}/ (${process.env.OUT_DIR ? 'pruebas' : 'producción'})`,
)
