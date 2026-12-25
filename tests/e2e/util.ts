import { expect, type Browser, type Page } from '@playwright/test'
/** Crea el plan como organizador y deja la pestaña en Inicio. */
export async function create(page: Page, name: string) {
  await page.goto('/entrar/')
  await page.getByLabel('Tu nombre o apodo').fill(name)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Crear el plan' }).click()
  await expect(page.getByRole('heading', { name: 'Organizar participantes' })).toBeVisible({ timeout: 20_000 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Preparamos Nochevieja' })).toBeVisible()
}
export async function addPeople(page: Page, names: string[]) {
  await page.goto('/organizar/')
  await page.getByRole('button', { name: /Añadir participantes/ }).click()
  await page.getByLabel('Apodos, uno por línea').fill(names.join('\n'))
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Añadir/ })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
export async function inviteCode(page: Page, name: string) {
  await page.goto('/organizar/')
  await page.getByRole('button', { name: 'Invitación de ' + name }).click()
  await page.getByRole('button', { name: 'Crear invitación' }).click()
  const code = (await page.getByTestId('codigo').textContent())!.trim()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  return code
}
export const PASSWORD = 'uvas-de-2027'
/** Otra persona, en su propio móvil, entra con su código. */
export async function join(browser: Browser, code: string, name: string) {
  const context = await browser.newContext(),
    page = await context.newPage(),
    errors = watch(page)
  await page.goto('/unirse/#c=' + code)
  await expect(page.getByRole('heading', { name: 'Hola, ' + name })).toBeVisible()
  await expect(page.getByTestId('usuario')).toHaveText(/^@/)
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar como ' + name }).click()
  await expect(page.getByRole('heading', { name: 'Mi actividad' })).toBeVisible({ timeout: 20_000 })
  return { context, page, errors }
}
type Kind = 'Quiero / necesito' | 'Yo lo llevo' | 'Compra en común' | 'Añadir una tarea'
export async function add(
  page: Page,
  kind: Kind,
  name: string,
  o: { quantity?: number; unit?: string; brand?: string; share?: boolean } = {},
) {
  await page.getByRole('button', { name: 'Añadir', exact: true }).click()
  const d = page.getByRole('dialog')
  await d.getByRole('button', { name: new RegExp(kind) }).click()
  await d.getByLabel(kind === 'Añadir una tarea' ? 'Qué hay que hacer' : 'Nombre del producto').fill(name)
  if (o.quantity) await d.getByRole('textbox', { name: 'Cantidad' }).fill(String(o.quantity))
  if (o.unit) await d.getByRole('combobox', { name: 'Unidad' }).fill(o.unit)
  if (o.brand) await d.getByLabel(/^Marca/).fill(o.brand)
  if (o.share) await d.getByRole('button', { name: 'Sí, se puede compartir' }).click()
  await d.getByRole('button', { name: 'Añadir', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
export async function openList(page: Page, name: string) {
  await page.goto('/listas/')
  await page
    .getByRole('link', { name: new RegExp(name) })
    .first()
    .click()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
}
/** Desde dentro de una lista. */
export async function addItem(page: Page, name: string) {
  await page.getByRole('button', { name: 'Añadir producto' }).click()
  const d = page.getByRole('dialog')
  await d.getByRole('button', { name: /Quiero \/ necesito/ }).click()
  await d.getByLabel('Nombre del producto').fill(name)
  await d.getByRole('button', { name: 'Añadir', exact: true }).click()
}
export const box = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true })
/** Falla si la página deja errores en consola. */
export function watch(page: Page) {
  const e: string[] = []
  page.on('pageerror', x => e.push(x.message))
  page.on('response', r => {
    if (r.status() === 404 || r.status() === 401) e.push(r.status() + ' ' + r.url() + ' en ' + page.url())
  })
  page.on('console', m => {
    if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to fetch|WebSocket/.test(m.text())) e.push(m.text())
  })
  return e
}
