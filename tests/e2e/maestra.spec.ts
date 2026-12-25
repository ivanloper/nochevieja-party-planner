// Las pruebas de la especificación (A–J), con varias personas en sus propios móviles.
import { expect, test, type Page } from '@playwright/test'
import { ok, root } from '../db/util.mjs'
import { add, addPeople, create, inviteCode, join, watch } from './util'

const dialog = (p: Page) => p.getByRole('dialog').last()
const card = (p: Page, name: string) =>
  p.getByTestId('producto').filter({ has: p.locator('b', { hasText: new RegExp(`^${name}$`) }) })
const close = (p: Page) => dialog(p).getByRole('button', { name: 'Cerrar' }).first().click()
/** El plan de la pestaña, leído de su base local, para comprobar después en PostgreSQL. */
const planOf = (p: Page) =>
  p.evaluate(
    () =>
      new Promise<string>(res => {
        const o = indexedDB.open('nochevieja')
        o.onsuccess = () => {
          const g = o.result.transaction('meta').objectStore('meta').get('event')
          g.onsuccess = () => res(g.result.value as string)
        }
      }),
  )
const synced = (p: Page) => expect(p.getByText('Pendiente de sincronizar')).toHaveCount(0, { timeout: 30_000 })

test('B y C: el apodo cambia, el usuario no, y la contraseña permite volver a entrar y se puede cambiar', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000)
  await create(page, 'Tomás')
  await addPeople(page, ['Andrés'])
  const andres = await join(browser, await inviteCode(page, 'Andrés'), 'Andrés'),
    J = andres.page

  await J.goto('/ajustes/')
  const account = J.getByRole('region', { name: 'Mi cuenta' })
  await expect(account).toContainText('@andres')
  await J.getByRole('button', { name: 'Editar apodo y foto' }).click()
  await J.getByLabel('Tu nombre o apodo').fill('Hugo')
  await dialog(J).getByRole('button', { name: 'Guardar' }).click()
  await J.reload()
  await expect(account).toContainText('Hugo')
  await expect(account).toContainText('@andres')
  await expect
    .poll(
      async () =>
        ok(
          await root
            .from('members')
            .select('display_name,username')
            .eq('event_id', await planOf(J))
            .eq('username', 'andres')
            .single(),
        ).display_name,
      { timeout: 20_000 },
    )
    .toBe('Hugo')

  const setPassword = async (password: string) => {
    await J.goto('/ajustes/?v=seguridad')
    await J.getByLabel('Contraseña nueva').fill(password)
    await J.getByRole('button', { name: /(Cambiar|Guardar) contraseña/ }).click()
    await expect(J.getByText('Contraseña guardada')).toBeVisible()
  }
  await setPassword('mazapan-rico')
  // No queda escrita en el dispositivo
  expect(await J.evaluate(() => JSON.stringify(localStorage))).not.toContain('mazapan-rico')

  const logout = async () => {
    await J.goto('/ajustes/')
    await J.getByRole('button', { name: /Cerrar sesión en este móvil/ }).click()
    await J.getByRole('button', { name: 'Cerrar y borrar de este móvil' }).click()
    await expect(J).toHaveURL(/bienvenida/, { timeout: 20_000 })
  }
  const enter = async (password: string) => {
    await J.goto('/acceder/')
    await J.getByLabel('Usuario').fill('andres')
    await J.getByLabel('Contraseña', { exact: true }).fill(password)
    await J.getByRole('button', { name: 'Entrar', exact: true }).click()
  }
  await logout()
  await enter('mazapan-rico')
  await expect(J.getByRole('heading', { name: 'Preparamos Nochevieja' })).toBeVisible({ timeout: 20_000 })
  await expect(J.getByText('Hola, Hugo')).toBeVisible()

  await setPassword('turron-blando')
  await logout()
  await enter('mazapan-rico')
  await expect(J.getByRole('alert')).toBeVisible()
  await enter('turron-blando')
  await expect(J.getByRole('heading', { name: 'Preparamos Nochevieja' })).toBeVisible({ timeout: 20_000 })
})

test('D a G e I: catálogo, respuestas propias, compra en común, compra registrada y todo guardado en la base de datos', async ({
  page,
  browser,
}) => {
  test.setTimeout(220_000)
  const errors = watch(page)
  await create(page, 'Tomás')
  await addPeople(page, ['Andrés', 'Sofía', 'Adrián', 'Nico'])
  const people = []
  for (const n of ['Andrés', 'Sofía', 'Adrián', 'Nico']) people.push(await join(browser, await inviteCode(page, n), n))
  const [J, M, V, S] = people.map(p => p.page)

  // D: Andrés añade Heineken; todos la ven y cada persona responde por sí misma
  await add(J, 'Quiero / necesito', 'Heineken', { quantity: 12, unit: 'lata' })
  await synced(J)
  for (const p of [M, V, S]) {
    await p.goto('/catalogo/')
    await expect(card(p, 'Heineken')).toContainText('Lo ha añadido Andrés', { timeout: 20_000 })
  }
  await card(M, 'Heineken').getByRole('button', { name: 'Lo quiero' }).click()
  await card(V, 'Heineken').getByRole('button', { name: 'Paso' }).click()
  await card(S, 'Heineken').getByRole('button', { name: 'Abrir Heineken' }).click()
  await dialog(S).getByRole('button', { name: 'Lo quiero' }).click()
  await dialog(S).getByLabel('Mi cantidad').fill('6')
  await dialog(S).getByRole('button', { name: 'Guardar mi respuesta' }).click()

  // E: se ve la respuesta de Sofía, pero Andrés no puede tocarla ni el producto es de otra persona
  await J.goto('/catalogo/')
  await card(J, 'Heineken').getByRole('button', { name: 'Abrir Heineken' }).click()
  const answers = dialog(J).getByTestId('respuesta')
  await expect(answers).toHaveCount(4, { timeout: 20_000 })
  await expect(answers.filter({ hasText: 'Sofía' })).toContainText('Lo quiere')
  await expect(answers.filter({ hasText: 'Adrián' })).toContainText('Paso')
  await expect(answers.filter({ hasText: 'Nico' })).toContainText('6 latas')
  await expect(answers.filter({ hasText: 'Sofía' }).getByRole('button')).toHaveCount(0)
  await expect(dialog(J)).toContainText('Producto creado por Andrés')
  await expect(dialog(J).getByRole('button', { name: 'Eliminar producto' })).toBeVisible()
  await M.goto('/catalogo/')
  await card(M, 'Heineken').getByRole('button', { name: 'Abrir Heineken' }).click()
  await expect(dialog(M)).toContainText('Solo esa persona puede cambiarlo')
  await expect(dialog(M).getByRole('button', { name: 'Eliminar producto' })).toHaveCount(0)
  await close(M)
  await close(J)

  // F: compra en común con participantes; cada cual confirma lo suyo
  await J.goto('/compra/')
  await J.getByRole('button', { name: 'Nueva compra en común' }).click()
  const d = dialog(J)
  await d.getByLabel('Nombre del producto').fill('Vodka')
  await d.getByRole('textbox', { name: 'Cantidad' }).fill('2')
  await d.getByRole('combobox', { name: 'Unidad' }).fill('botella')
  await expect(d.getByText('1 de 5')).toBeVisible()
  await d.getByRole('checkbox', { name: 'Sofía' }).check()
  await d.getByRole('checkbox', { name: 'Adrián' }).check()
  await expect(d.getByText('3 de 5')).toBeVisible()
  await d.getByRole('button', { name: 'Añadir', exact: true }).click()
  await synced(J)
  await expect(J.getByTestId('comun')).toHaveCount(1)
  await expect(S.getByTestId('comun')).toHaveCount(0)
  await M.goto('/compra/')
  const vodka = M.getByTestId('comun')
  await expect(vodka).toContainText('Creado por Andrés', { timeout: 20_000 })
  await vodka.getByRole('button', { name: 'Te han invitado: responde' }).click()
  await dialog(M).getByRole('button', { name: 'Participo', exact: true }).click()
  await close(M)
  await J.goto('/compra/')
  await J.getByTestId('comun').getByRole('button', { name: 'Ver todos (3)' }).click()
  const part = dialog(J).getByTestId('participa')
  await expect(part.filter({ hasText: 'Sofía' })).toContainText('Confirmado', { timeout: 20_000 })
  await expect(part.filter({ hasText: 'Adrián' })).toContainText('Invitado')
  await close(J)

  // G: Sofía se encarga y compra dos botellas; queda registrado y el autor sigue siendo Andrés
  await vodka.getByRole('button', { name: 'Abrir Vodka' }).click()
  await dialog(M).getByRole('button', { name: 'Me encargo de comprarlo' }).click()
  await dialog(M).getByRole('button', { name: 'He comprado' }).click()
  await expect(dialog(M).getByLabel('Cuánto', { exact: true })).toHaveValue('2')
  await dialog(M).getByRole('button', { name: 'Guardar compra' }).click()
  await expect(dialog(M).getByTestId('compra')).toContainText('2 botellas')
  await expect(dialog(M)).toContainText('Producto creado por Andrés. Comprado por Sofía.')
  await close(M)
  await expect(M.getByTestId('comun')).toContainText('Comprada')
  await synced(M)
  await M.goto('/mi/')
  await M.getByRole('button', { name: 'Mis compras' }).click()
  await expect(M.getByTestId('mi-compra')).toContainText('Vodka')
  await expect(M.getByTestId('mi-compra')).toContainText('Comprado')
  await J.goto('/compra/?v=comprado')
  await J.getByRole('button', { name: 'Por persona' }).click()
  await expect(J.getByRole('region', { name: 'Compras de Sofía' })).toContainText('Vodka', { timeout: 20_000 })

  // I: lo que se ve está en PostgreSQL, ligado a su persona y a su evento
  const event = await planOf(J),
    names = new Map(
      ok(await root.from('members').select('id,display_name').eq('event_id', event)).map(
        (m: { id: string; display_name: string }) => [m.id, m.display_name],
      ),
    )
  const items = ok(
    await root
      .from('items')
      .select('id,name,created_by,entry_type,status')
      .eq('event_id', event)
      .in('name', ['Heineken', 'Vodka']),
  ) as { id: string; name: string; created_by: string; entry_type: string; status: string }[]
  const beer = items.find(i => i.name === 'Heineken')!,
    drink = items.find(i => i.name === 'Vodka' && i.entry_type === 'common')!
  expect([names.get(beer.created_by), names.get(drink.created_by), drink.status]).toEqual([
    'Andrés',
    'Andrés',
    'comprado',
  ])
  const replies = ok(await root.from('responses').select('member_id,response,quantity').eq('item_id', beer.id)) as {
    member_id: string
    response: string
    quantity: number
  }[]
  expect(replies.map(r => `${names.get(r.member_id)} ${r.response} ${Number(r.quantity)}`).sort()).toEqual([
    'Adrián paso 1',
    'Andrés quiero 12',
    'Nico quiero 6',
    'Sofía quiero 1',
  ])
  const joined = ok(await root.from('purchase_members').select('member_id,status').eq('item_id', drink.id)) as {
    member_id: string
    status: string
  }[]
  expect(joined.map(r => `${names.get(r.member_id)} ${r.status}`).sort()).toEqual([
    'Adrián invitado',
    'Andrés confirmado',
    'Sofía confirmado',
  ])
  const bought = ok(await root.from('purchases').select('member_id,quantity,unit').eq('item_id', drink.id)) as {
    member_id: string
    quantity: number
    unit: string
  }[]
  expect(bought.map(r => `${names.get(r.member_id)} ${Number(r.quantity)} ${r.unit}`)).toEqual(['Sofía 2 botella'])

  expect([...errors, ...people.flatMap(p => p.errors)].filter(x => !/40[13]/.test(x))).toEqual([])
})
