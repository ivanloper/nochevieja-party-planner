// Convierte las cabeceras generales de public/_headers en un archivo que nginx entiende.
import fs from 'node:fs'

const lines = fs.readFileSync(new URL('../public/_headers', import.meta.url), 'utf8').split(/\r?\n/)
const from = lines.indexOf('/*') + 1
const out = []
for (let i = from; i < lines.length && /^\s+\S/.test(lines[i]); i++) {
  const [name, ...value] = lines[i].trim().split(': ')
  out.push(`add_header ${name} "${value.join(': ')}" always;`)
}
fs.writeFileSync(new URL('headers.conf', import.meta.url), out.join('\n') + '\n')
console.log(`deploy/headers.conf: ${out.length} cabeceras`)
