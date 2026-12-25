// Hace las capturas de docs/screenshots con la aplicación de verdad y datos inventados.
// Antes: npm run db:start && npm run build:test      Después: npm run screenshots
// Solo habla con el Supabase local: se niega a funcionar con cualquier otro.
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { executable, gpu } from './browser.mjs'
import { single } from '../tests/db/util.mjs'

if (!/NEXT_PUBLIC_SUPABASE_URL=http:\/\/127\.0\.0\.1:/.test(fs.readFileSync('.env.test.local', 'utf8')))
  throw new Error('.env.test.local no apunta al Supabase local')
const DIR = 'docs/screenshots'
const PORT = 3131
const PEOPLE = ['Mazapán', 'Polvorón', 'Serpentina', 'Champán', 'Doce Uvas', 'Confeti', 'Peladilla']
fs.mkdirSync(DIR, { recursive: true })

await single(false)
const server = spawn('node', ['scripts/serve.mjs'], {
  env: { ...process.env, PORT: String(PORT), OUT_DIR: 'out-test' },
  stdio: 'ignore',
})
const browser = await chromium.launch({ executablePath: executable(), args: gpu })
const context = viewport =>
  browser.newContext({
    baseURL: `http://localhost:${PORT}`,
    viewport,
    deviceScaleFactor: 2,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    hasTouch: viewport.width < 700,
  })
const phone = { width: 390, height: 844 }
const files = []

async function shoot(page, name, { settle = 700, path, before } = {}) {
  if (path) await page.goto(path)
  await before?.()
  await page.waitForLoadState('networkidle')
  // El aviso de instalar y los mensajes pasajeros no forman parte de la pantalla
  await page.addStyleTag({ content: '[popover]{display:none!important}' })
  await page.waitForTimeout(settle)
  const { width } = page.viewportSize()
  await sharp(await page.screenshot())
    .resize(width < 700 ? 780 : 1600)
    .webp({ quality: 86 })
    .toFile(`${DIR}/${name}.webp`)
  files.push(name)
}
const dialog = page => page.getByRole('dialog').last()
async function add(page, kind, name, o = {}) {
  await page.getByRole('button', { name: 'Añadir', exact: true }).click()
  const d = dialog(page)
  await d.getByRole('button', { name: new RegExp(kind) }).click()
  await d.getByLabel('Nombre del producto').fill(name)
  if (o.quantity) await d.getByRole('textbox', { name: 'Cantidad' }).fill(String(o.quantity))
  if (o.unit) await d.getByRole('combobox', { name: 'Unidad' }).fill(o.unit)
  await d.getByRole('button', { name: 'Añadir', exact: true }).click()
  await page.getByRole('dialog').first().waitFor({ state: 'detached' })
}

try {
  const organiser = await context(phone)
  const page = await organiser.newPage()
  await shoot(page, 'bienvenida', { path: '/bienvenida/', settle: 1500 })

  // Quien organiza crea el plan e invita
  await page.goto('/entrar/')
  await page.getByLabel('Tu nombre o apodo').fill('Turrón')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Crear el plan' }).click()
  await page.getByRole('heading', { name: 'Organizar participantes' }).waitFor()
  await page.getByRole('button', { name: /Añadir participantes/ }).click()
  await page.getByLabel('Apodos, uno por línea').fill(PEOPLE.join('\n'))
  await dialog(page)
    .getByRole('button', { name: /^Añadir/ })
    .click()
  await page.getByRole('dialog').first().waitFor({ state: 'detached' })
  const codes = []
  for (const name of PEOPLE.slice(0, 4)) {
    await page.getByRole('button', { name: 'Invitación de ' + name }).click()
    await page.getByRole('button', { name: 'Crear invitación' }).click()
    codes.push((await page.getByTestId('codigo').textContent()).trim())
    await page.getByRole('button', { name: 'Cerrar' }).click()
  }

  // Cuatro personas entran a la vez, cada una en su móvil
  const wishes = [
    [
      ['Quiero / necesito', 'Uvas', 12, 'ud.'],
      ['Yo lo llevo', 'Altavoz', 1, 'ud.'],
    ],
    [
      ['Quiero / necesito', 'Uvas', 12, 'ud.'],
      ['Yo lo llevo', 'Guirnalda de luces', 2, 'ud.'],
    ],
    [
      ['Quiero / necesito', 'Mosto', 2, 'botella'],
      ['Yo lo llevo', 'Turrones', 3, 'caja'],
    ],
    [
      ['Compra en común', 'Cava', 6, 'botella'],
      ['Quiero / necesito', 'Uvas', 24, 'ud.'],
    ],
  ]
  const guests = await Promise.all(
    codes.map(async (code, i) => {
      const guest = await (await context(phone)).newPage()
      await guest.goto('/unirse/#c=' + code)
      await guest.getByRole('heading', { name: 'Hola, ' + PEOPLE[i] }).waitFor()
      if (i === 0) await shoot(guest, 'unirse')
      await guest.getByLabel('Contraseña', { exact: true }).fill('doce-campanadas')
      await guest.getByRole('button', { name: 'Entrar como ' + PEOPLE[i] }).click()
      await guest.getByRole('heading', { name: 'Mi actividad' }).waitFor()
      for (const [kind, name, quantity, unit] of wishes[i]) await add(guest, kind, name, { quantity, unit })
      return guest
    }),
  )
  await page.waitForTimeout(2500)
  await shoot(page, 'avisos', { path: '/avisos/' })
  await shoot(page, 'participantes', { path: '/participantes/' })
  await shoot(guests[0], 'mi-actividad', { path: '/mi/' })

  // Una lista con parte de la compra hecha
  await page.goto('/listas/')
  await page
    .getByRole('link', { name: /Compra de comida/ })
    .first()
    .click()
  for (const name of ['Pan', 'Turrones', 'Jamón'])
    await page.getByRole('checkbox', { name, exact: true }).first().click()
  const list = page.url()
  await shoot(page, 'lista', { before: () => page.evaluate(() => scrollTo(0, 330)) })
  await shoot(page, 'compra', { path: '/compra/' })
  await shoot(page, 'inicio', { path: '/', settle: 3500 })
  await shoot(page, 'reloj', {
    path: '/reloj/',
    settle: 1500,
    before: () =>
      page
        .getByRole('button', { name: 'Ensayar las campanadas' })
        .click()
        .then(() => page.waitForTimeout(13_500)),
  })
  await shoot(page, 'juegos', { path: '/juegos/' })
  await shoot(page, 'ideas', { path: '/ideas/' })

  await page.setViewportSize({ width: 1440, height: 900 })
  await shoot(page, 'escritorio-inicio', { path: '/', settle: 3500 })
  await shoot(page, 'escritorio-lista', { path: list })
} finally {
  await browser.close()
  server.kill()
  await single(true)
}
console.log(files.length + ' capturas en ' + DIR)
