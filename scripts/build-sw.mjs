// Crea out/sw.js con la lista exacta de archivos de esta versión.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
const OUT = process.env.OUT_DIR ?? 'out'
const files = []
const walk = d => {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name)
    if (f.isDirectory()) walk(p)
    else files.push(p)
  }
}
walk(OUT)
// En Windows, Next guarda «__next.listas/__PAGE__.txt» pero el navegador pide «__next.listas.__PAGE__.txt»
for (const f of files) {
  const parts = path.relative(OUT, f).split(path.sep),
    i = parts.findIndex(p => p.startsWith('__next.'))
  if (i >= 0 && i < parts.length - 1) {
    const to = path.join(OUT, ...parts.slice(0, i), parts.slice(i).join('.'))
    fs.renameSync(f, to)
  }
}
for (const f of files) {
  const d = path.dirname(f)
  if (/__next\.[^\\/]*/.test(d)) {
    const top = d.slice(0, d.search(/__next\./)) + d.match(/__next\.[^\\/]*/)[0]
    fs.rmSync(top, { recursive: true, force: true })
  }
}
files.length = 0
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
