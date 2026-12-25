// Escribe un .env con los datos del Supabase local que está en marcha (npx supabase start).
// Uso: node scripts/local-env.mjs .env.local
import { execSync } from 'node:child_process'
import fs from 'node:fs'

const file = process.argv[2] ?? '.env.local'
let status = ''
try {
  status = execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
} catch {
  console.error('El Supabase local no está en marcha. Ejecuta antes: npm run db:start')
  process.exit(1)
}
const read = name => status.match(new RegExp(`^${name}="?([^"\\r\\n]+)`, 'm'))?.[1]
const url = read('API_URL')
const key = read('PUBLISHABLE_KEY') ?? read('ANON_KEY')
if (!url || !key) {
  console.error('No se han podido leer los datos del Supabase local.')
  process.exit(1)
}
if (fs.existsSync(file) && !fs.readFileSync(file, 'utf8').includes(url)) {
  console.error(`${file} ya existe y apunta a otro sitio. Muévelo o bórralo antes.`)
  process.exit(1)
}
fs.writeFileSync(
  file,
  `NEXT_PUBLIC_SUPABASE_URL=${url}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}\n${file.includes('test') ? 'OUT_DIR=out-test\n' : ''}`,
)
console.log(`${file} apunta al Supabase local (${url})`)
