import { expect, test, type Page } from '@playwright/test'
import { add, addPeople, box, create, inviteCode, join, watch } from './util'

test('veinte plazas, invitación de un solo uso y sesión que sobrevive a cerrar la app', async ({ page, browser }) => {
  test.setTimeout(120_000)
  const errors = watch(page)
  await create(page, 'Tomás')
  const names = ['Andrés', 'Sofía', 'Nico', ...Array.from({ length: 16 }, (_, i) => `Persona ${i + 4}`)]
  await addPeople(page, names)
  await expect(page.getByTestId('participante')).toHaveCount(20)
  await expect(page.getByRole('button', { name: 'Las plazas están completas' })).toBeDisabled()
  const code = await inviteCode(page, 'Andrés')
  expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/)

  const andres = await join(browser, code, 'Andrés')
  await andres.page.reload()
  await expect(andres.page.getByRole('heading', { name: 'Mi actividad' })).toBeVisible()
  await andres.page.close()
  const again = await andres.context.newPage()
  await again.goto('/')
  await expect(again.getByText('Hola, Andrés')).toBeVisible()
  await again.goto('/bienvenida/')
  await expect(again.getByRole('link', { name: /Continuar como Andrés · @andres/ })).toBeVisible()

  // El código ya usado no vale en otro móvil, y uno inventado tampoco
  const other = await (await browser.newContext()).newPage()
  await other.goto('/unirse/#c=' + code)
  await expect(other.getByText('Este código no vale')).toBeVisible()
  await other.getByLabel('Código de invitación').fill('AAAA-BBBB-CCCC')
  await other.getByRole('button', { name: 'Continuar', exact: true }).click()
  await expect(other.getByText('Este código no vale')).toBeVisible()
  await other.goto('/')
  await expect(other).toHaveURL(/bienvenida/)

  await page.goto('/organizar/')
  await expect(page.getByTestId('participante').filter({ hasText: '@andres' })).toContainText('Activo')
  // Revocar: ese móvil deja de entrar
  await page.getByRole('button', { name: 'Editar a Andrés' }).click()
  await page.getByRole('button', { name: 'Revocar acceso o sustituir' }).click()
  await page.getByRole('button', { name: 'Sí, revocar su acceso' }).click()
  await expect(page.getByTestId('participante').filter({ hasText: '@andres' })).toContainText('Acceso revocado')
  await again.goto('/')
  await expect(again.getByText('Ya no tienes acceso a este plan')).toBeVisible({ timeout: 20_000 })
  expect(errors).toEqual([])
})

test('cada cual lo suyo, compra sumada, cobertura confirmada y tiempo real', async ({ page, browser }) => {
  test.setTimeout(150_000)
  const errors = watch(page)
  await create(page, 'Tomás')
  await addPeople(page, ['Andrés', 'Sofía', 'Nico'])
  const andres = await join(browser, await inviteCode(page, 'Andrés'), 'Andrés')
  const sofia = await join(browser, await inviteCode(page, 'Sofía'), 'Sofía')
  const nico = await join(browser, await inviteCode(page, 'Nico'), 'Nico')
  const J = andres.page,
    M = sofia.page,
    S = nico.page

  await add(J, 'Quiero / necesito', 'Cerveza', { quantity: 6, unit: 'lata', brand: 'Heineken' })
  await add(M, 'Quiero / necesito', 'Cerveza', { quantity: 4, unit: 'lata', brand: 'Heineken' })
  await add(S, 'Quiero / necesito', 'Cerveza', { quantity: 2, unit: 'lata', brand: 'Amstel' })
  await add(J, 'Quiero / necesito', 'Vodka', { unit: 'botella' })
  await add(M, 'Yo lo llevo', 'Vodka', { unit: 'botella', share: true })
  await add(S, 'Yo lo llevo', 'Altavoz')
  await add(J, 'Quiero / necesito', 'Ron', { unit: 'botella' })
  await add(S, 'Yo lo llevo', 'Ron', { unit: 'botella' })

  // Una sola línea con el total y el desglose por marca y persona
  const group = (p: Page, name: string) =>
    p.getByTestId('grupo').filter({ has: p.locator('b', { hasText: new RegExp(`^${name}(Prioritario)?$`) }) })
  await J.goto('/compra/?v=comprar')
  const beer = group(J, 'Cerveza')
  await expect(beer).toHaveCount(1)
  await expect(beer).toContainText('12 latas')
  await expect(beer).toContainText('Heineken · 10 latas')
  await expect(beer).toContainText('Amstel · 2 latas')
  await expect(beer).toContainText('Sofía')

  // Lo de otra persona se ve, pero no se edita ni se borra
  await J.goto('/participantes/')
  await J.getByRole('link', { name: /Nico/ }).click()
  await J.getByRole('button', { name: 'Ver Altavoz' }).click()
  const d = J.getByRole('dialog')
  await expect(d).toContainText('De Nico')
  await expect(d.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0)
  await expect(d.getByRole('button', { name: 'Eliminar producto' })).toHaveCount(0)
  await J.getByRole('button', { name: 'Cerrar' }).first().click()
  await expect(box(J, 'Altavoz')).toBeDisabled()

  // Solo se ofrece lo compartible, y hay que confirmarlo
  await J.goto('/mi/')
  await expect(J.getByText('Sofía lleva Vodka')).toBeVisible()
  await expect(J.getByText('Nico lleva Ron')).toHaveCount(0)
  await J.getByRole('button', { name: /Sí, cubrir 1 botella/ }).click()
  await expect(J.getByText('Cubierto con lo que ya se lleva')).toBeVisible()
  await J.goto('/compra/?v=comprar')
  await expect(group(J, 'Vodka')).toContainText('Cubierto')
  await expect(group(J, 'Ron')).toContainText('Falta 1 botella')
  await M.goto('/mi/')
  await M.getByRole('button', { name: 'Lo que llevo' }).click()
  await expect(M.getByRole('button', { name: 'Editar Vodka' })).toBeVisible()

  // Me encargo: a los demás les llega en directo y ya no pueden cogerlo
  await M.goto('/compra/?v=comprar')
  await J.goto('/compra/?v=comprar')
  await S.goto('/compra/?v=comprar')
  await group(S, 'Cerveza').getByRole('button', { name: 'Me encargo' }).click()
  for (const p of [J, M]) await expect(group(p, 'Cerveza')).toContainText('Alguien se encarga', { timeout: 20_000 })
  await expect(group(J, 'Cerveza').getByRole('button', { name: 'Me encargo' })).toHaveCount(0)

  // Sin conexión: se guarda, se marca como pendiente y al volver llega sin duplicarse
  await J.goto('/mi/')
  await andres.context.setOffline(true)
  await add(J, 'Quiero / necesito', 'Sorbete de limón')
  await expect(J.getByText('Pendiente de sincronizar').first()).toBeVisible()
  await andres.context.setOffline(false)
  await expect(J.getByText('Pendiente de sincronizar')).toHaveCount(0, { timeout: 30_000 })
  await expect(group(M, 'Sorbete de limón')).toHaveCount(1, { timeout: 20_000 })
  await J.reload()
  await expect(J.getByRole('button', { name: 'Editar Sorbete de limón' })).toHaveCount(1)

  // Exportar lo que hay de verdad
  await M.getByRole('button', { name: 'Copiar' }).click()
  const text = await M.evaluate(() => navigator.clipboard.readText()).catch(() => '')
  if (text) {
    expect(text).toContain('Cerveza · pedido 12 latas')
    expect(text).toContain('Amstel')
  }
  const [file] = await Promise.all([M.waitForEvent('download'), M.getByRole('button', { name: 'PDF' }).click()])
  expect(file.suggestedFilename()).toBe('lista-de-compra.pdf')

  expect([...errors, ...andres.errors, ...sofia.errors, ...nico.errors].filter(x => !/40[13]/.test(x))).toEqual([])
})

test('una votación por persona', async ({ page, browser }) => {
  await create(page, 'Tomás')
  await addPeople(page, ['Sofía'])
  const sofia = await join(browser, await inviteCode(page, 'Sofía'), 'Sofía')
  await page.goto('/votaciones/')
  await page.getByRole('button', { name: 'Nueva votación' }).click()
  await page.getByLabel('Pregunta').fill('¿Qué menú?')
  await page.getByLabel('Opciones, una por línea').fill('Omnívoro\nVegetariano')
  await page.getByRole('button', { name: 'Abrir votación' }).click()
  const M = sofia.page
  await M.goto('/votaciones/')
  await M.getByRole('button', { name: /Omnívoro/ }).click()
  await M.getByRole('button', { name: /Vegetariano/ }).click()
  await expect(M.getByText('1 voto')).toBeVisible()
  await expect(page.getByText('1 voto')).toBeVisible({ timeout: 20_000 })
  await expect(M.getByRole('button', { name: 'Cerrar votación' })).toHaveCount(0)
})
