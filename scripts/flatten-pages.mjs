import fs from 'node:fs'
import path from 'node:path'

/** En Windows, Next guarda «__next.listas/__PAGE__.txt» pero el navegador pide «__next.listas.__PAGE__.txt». */
export function flattenPages(out) {
  const files = fs
    .readdirSync(out, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile())
    .map(f => path.join(f.parentPath, f.name))
  const folders = new Set()
  for (const f of files) {
    const parts = path.relative(out, f).split(path.sep),
      i = parts.findIndex(p => p.startsWith('__next.'))
    if (i < 0 || i === parts.length - 1) continue
    fs.renameSync(f, path.join(out, ...parts.slice(0, i), parts.slice(i).join('.')))
    folders.add(path.join(out, ...parts.slice(0, i + 1)))
  }
  for (const d of folders) fs.rmSync(d, { recursive: true, force: true })
}
