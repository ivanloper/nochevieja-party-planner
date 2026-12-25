import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { addPeople, create, inviteCode, join, watch } from './util'

const axe = async (page: import('@playwright/test').Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id + ' ' + v.nodes[0]?.target)).toEqual([])

test('el grupo añade sus looks y sus playlists', async ({ page, browser }) => {
  test.setTimeout(150_000)
  const errors = watch(page)
  await create(page, 'Tomás')
  await addPeople(page, ['Ana'])
  const ana = await join(browser, await inviteCode(page, 'Ana'), 'Ana'),
    A = ana.page

  // Un look de mujer, con sus prendas, que se puede mandar a la lista
  await A.goto('/ideas/?t=looks')
  await A.getByRole('button', { name: 'Añadir un look de mujer' }).click()
  const d = A.getByRole('dialog')
  await d.getByLabel('Nombre del look').fill('Lentejuelas doradas')
  await d.getByLabel('Descripción (opcional)').fill('Para brillar a las doce.')
  await d.getByLabel('Prendas, una por línea (opcional)').fill('Vestido de lentejuelas\nSandalias doradas')
  await d.locator('input[type=file]').last().setInputFiles('public/fotos/traje.webp')
  await expect(d.getByText('Foto elegida.')).toBeVisible()
  await axe(A)
  await d.getByRole('button', { name: 'Guardar look' }).click()
  const card = A.getByRole('article').filter({ hasText: 'Lentejuelas doradas' })
  await expect(card).toContainText('De Ana')
  await expect(card.getByRole('img', { name: 'Lentejuelas doradas' })).toBeVisible()
  await card.getByRole('button', { name: 'Añadir a mi lista de ropa' }).click()
  await expect(card.getByRole('button', { name: 'Ya está en tu lista' })).toBeVisible()

  // Quien organiza lo ve en la pestaña de mujer, no en la de hombre, y puede añadir uno de hombre
  await page.goto('/ideas/?t=looks')
  await expect(page.getByRole('img', { name: 'Lentejuelas doradas' })).toBeVisible({ timeout: 20_000 }) // la foto llega al otro móvil
  await page.screenshot({ path: 'test-results/looks.png' })
  await page.getByRole('button', { name: 'Hombre', exact: true }).click()
  await expect(page.getByText('Lentejuelas doradas')).toHaveCount(0)
  await page.getByRole('button', { name: 'Añadir un look de hombre' }).click()
  await page.getByRole('dialog').getByLabel('Nombre del look').fill('Jersey de renos')
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar look' }).click()
  await expect(
    page
      .getByRole('article')
      .filter({ hasText: 'Jersey de renos' })
      .getByRole('button', { name: 'Añadir a mi lista de ropa' }),
  ).toHaveCount(0)

  // Una playlist con título y enlace; un enlace que no lo es no se guarda
  await A.goto('/ideas/?t=musica')
  await A.getByRole('button', { name: 'Añadir playlist' }).click()
  const m = A.getByRole('dialog')
  await m.getByLabel('Título').fill('Reguetón de Ana')
  await m.getByLabel('Enlace').fill('no es un enlace')
  await m.getByRole('button', { name: 'Guardar playlist' }).click()
  await expect(m.getByRole('alert')).toContainText('enlace')
  await m.getByLabel('Enlace').fill('open.spotify.com/playlist/abc')
  await m.getByRole('button', { name: 'Guardar playlist' }).click()
  await expect(A.getByRole('link', { name: 'Abrir Reguetón de Ana' })).toHaveAttribute(
    'href',
    'https://open.spotify.com/playlist/abc',
  )
  await axe(A)

  // La ve el resto; quien organiza puede editarla y borrarla, y deshacer el borrado
  await page.goto('/ideas/?t=musica')
  await expect(page.getByRole('link', { name: 'Abrir Reguetón de Ana' })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Editar Reguetón de Ana' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar playlist' }).click()
  await expect(page.getByRole('link', { name: 'Abrir Reguetón de Ana' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByRole('link', { name: 'Abrir Reguetón de Ana' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Abrir Reguetón de Ana' })).toBeVisible()
  await page.screenshot({ path: 'test-results/musica.png' })
  expect(errors).toEqual([])
})
