import { expect, test } from '@playwright/test'
import { create, watch } from './util'
test('dados 3D: el número del dado y el de la persona coinciden con el resultado', async ({ page }) => {
  const errors = watch(page)
  await create(page, 'Marta')
  await page.goto('/juegos/')
  await expect(page.getByRole('button', { name: 'Lanzar los dados' })).toBeDisabled()
  for (const n of ['Leo', 'Noa', 'Iker']) {
    await page.getByLabel('Nombre de quien juega').fill(n)
    await page.getByLabel('Nombre de quien juega').press('Enter')
    await expect(page.getByRole('button', { name: `Quitar a ${n}` })).toBeVisible()
  }
  await expect(page.locator('canvas')).toBeVisible()
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Lanzar los dados' }).click()
    const d = page.getByRole('dialog')
    await expect(d.getByText(/Dado: [1-6]/)).toBeVisible({ timeout: 15_000 })
    const n = Number((await d.getByText(/Persona: \d/).textContent())!.replace(/\D/g, ''))
    await expect(d.getByText(['Leo', 'Noa', 'Iker'][n - 1], { exact: true })).toBeVisible()
    await d.getByRole('button', { name: i ? 'Paso' : 'Reto hecho' }).click()
  }
  await expect(page.getByText(/va en cabeza con 1 reto/)).toBeVisible()
  await page.getByRole('button', { name: /Atrevidos/ }).click()
  await page.getByRole('button', { name: 'Somos mayores de edad' }).click()
  await page.getByRole('button', { name: 'Juegos de beber' }).click()
  await page.getByRole('button', { name: 'Yo nunca' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByText(/^Yo nunca (me |he )/)).toBeVisible()
  expect(errors).toEqual([])
})
test('foto con marco y gorro: guardar, descargar y compartir', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(navigator, {})
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', {
      value: async (d: ShareData) => {
        ;(window as never as { shared: number }).shared = d.files![0].size
      },
    })
  })
  const errors = watch(page)
  await create(page, 'Marta')
  await page.goto('/fotos/')
  await page.getByRole('button', { name: 'Hacer foto' }).click()
  const d = page.getByRole('dialog', { name: 'Cámara navideña' })
  await expect(d.locator('video')).toBeVisible()
  await page.waitForFunction(() => (document.querySelector('video')?.videoWidth ?? 0) > 0)
  await d.getByRole('button', { name: 'Hacer foto' }).click()
  await expect(d.getByAltText('Foto hecha')).toBeVisible()
  await d.getByRole('button', { name: 'Disfraz' }).click()
  await d.getByRole('button', { name: 'Añadir Gorro de Papá Noel' }).click()
  await d.getByRole('button', { name: 'Más grande' }).click()
  await d.getByRole('button', { name: 'Listo' }).click()
  await d.getByRole('button', { name: 'Compartir' }).click()
  await page.waitForFunction(() => (window as never as { shared: number }).shared > 20000)
  const dl = page.waitForEvent('download')
  await d.getByRole('button', { name: 'Descargar' }).click()
  expect((await dl).suggestedFilename()).toBe('nochevieja-2027.jpg')
  await d.getByRole('button', { name: 'Guardar' }).click()
  await expect(d.getByRole('button', { name: 'Guardada' })).toBeVisible()
  await d.getByRole('button', { name: 'Cerrar cámara' }).click()
  await expect(page.getByRole('button', { name: /^Ver foto/ })).toHaveCount(1)
  expect(errors).toEqual([])
})
test('escanear un ticket marca lo pendiente y añade lo nuevo', async ({ page, browser }) => {
  test.setTimeout(100_000)
  const t = await (await browser.newContext({ deviceScaleFactor: 2.5 })).newPage()
  await t.setViewportSize({ width: 420, height: 620 })
  await t.setContent(`<body style="margin:0;background:#8d8a84"><pre style="margin:26px;padding:20px;background:#fbfaf6;color:#222;font:15px/1.5 'Courier New',monospace;transform:rotate(-.8deg)">       MERCADONA, S.A.
  C/ ANTONIO MACHADO 125
31/12/2026 11:42  OP: 123456
FACTURA SIMPLIFICADA
   Descripción   P. Unit Importe
1 GAMBAS PELADAS         7,95
2 QUESO BRIE       2,35  4,70
1 SALMON AHUMADO         5,49
1 UVA BLANCA             3,20
1 PAN DE MOLDE           1,45
1 TURRON BLANDO          2,99
     TOTAL (€)          25,78
     TARJETA BANCARIA   25,78
IVA  BASE IMPONIBLE  CUOTA</pre>`)
  const png = await t.screenshot()
  await create(page, 'Marta')
  await page.goto('/tickets/')
  await page
    .getByLabel('Elegir fotos de tickets')
    .setInputFiles({ name: 'ticket.png', mimeType: 'image/png', buffer: png })
  await expect(page.getByText('Revisa los productos')).toBeVisible({ timeout: 70_000 })
  const names = await page
    .getByLabel('Producto', { exact: true })
    .evaluateAll(l => l.map(x => (x as HTMLInputElement).value))
  console.log(
    names,
    await page.getByLabel('Tienda').inputValue(),
    await page.getByLabel('Fecha').inputValue(),
    await page.getByLabel('Total del ticket (€)').inputValue(),
  )
  expect(names.length).toBe(6)
  await expect(page.getByLabel('Fecha')).toHaveValue('2026-12-31')
  await expect(page.getByLabel('Total del ticket (€)')).toHaveValue('25,78')
  await expect(page.getByText('Marcará «Gambas peladas»')).toBeVisible()
  await page.getByRole('button', { name: /^Guardar 6/ }).click()
  await expect(page.getByRole('heading', { name: 'Compra común' })).toBeVisible()
  await expect(page.getByRole('checkbox')).toHaveCount(6)
  await expect(page.getByText('25,78 €').first()).toBeVisible()
})
