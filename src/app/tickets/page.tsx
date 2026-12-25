'use client'
import { Suspense, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Camera, Images, Plus, Trash2 } from 'lucide-react'
import { usePlan, useRows } from '@/components/app'
import { ActionBar, Btn, Empty, Field, Header, Icon3D, Note, Progress, RoundBtn, useImage } from '@/components/ui'
import { ItemRow, ItemSheet, newItem, useTargetList } from '@/components/items'
import { useWho } from '@/components/entry'
import { useBuy, useFacts } from '@/components/shop'
import { can, isShop, needsOf, unitKey } from '@/lib/entries'
import { insert, remove, restore, saveImage } from '@/lib/db'
import { category, guess, sameProduct } from '@/lib/icons'
import { readReceipt, sumLines } from '@/lib/receipt'
import { euro } from '@/lib/menu'
import type { Item } from '@/lib/types'
import { shrink } from '@/lib/photo'
type Line = { id: number; name: string; qty: string; price: string; skip?: boolean }
const n = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0)
export default function Page() {
  return (
    <Suspense>
      <Tickets />
    </Suspense>
  )
}
function Tickets() {
  const id = useSearchParams().get('id')
  return id ? <Saved id={id} /> : <Scan />
}
function Scan() {
  const r = useRouter(),
    { eventId, me, toast } = usePlan(),
    facts = useFacts(),
    items = facts.items,
    lists = useRows('lists'),
    target = useTargetList(),
    who = useWho(),
    buy = useBuy()
  const cam = useRef<HTMLInputElement>(null),
    gal = useRef<HTMLInputElement>(null),
    seq = useRef(0),
    queue = useRef<File[]>([])
  const [file, setFile] = useState<File | null>(null),
    [url, setUrl] = useState(''),
    [work, setWork] = useState<{ p: number; t: string } | null>(null),
    [err, setErr] = useState(''),
    [left, setLeft] = useState(0),
    [saving, setSaving] = useState(false)
  const [store, setStore] = useState(''),
    [date, setDate] = useState(''),
    [total, setTotal] = useState(''),
    [lines, setLines] = useState<Line[] | null>(null)
  const open = async (f: File) => {
    setFile(f)
    setLines(null)
    setErr('')
    setUrl(u => {
      if (u) URL.revokeObjectURL(u)
      return URL.createObjectURL(f)
    })
    setWork({ p: 0.05, t: 'Preparando la foto…' })
    try {
      const t = await readReceipt(f, (p, t) => setWork({ p, t }))
      setStore(t.store)
      setDate(t.date ?? '')
      setTotal(t.total != null ? String(t.total).replace('.', ',') : '')
      setLines(
        t.lines.map(l => ({
          id: ++seq.current,
          name: l.name,
          qty: String(l.qty).replace('.', ','),
          price: l.price.toFixed(2).replace('.', ','),
        })),
      )
      if (!t.lines.length)
        setErr('No he podido leer productos en esta foto. Prueba con más luz y el ticket estirado, o añádelos a mano.')
    } catch {
      setErr(
        navigator.onLine
          ? 'No se ha podido abrir el lector. Vuelve a intentarlo o añade los productos a mano.'
          : 'La primera vez hace falta conexión para descargar el lector. Puedes añadir los productos a mano.',
      )
      setLines([])
    } finally {
      setWork(null)
    }
  }
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const a = [...(e.target.files ?? [])]
    e.target.value = ''
    if (!a.length) return
    queue.current = a.slice(1)
    setLeft(a.length - 1)
    void open(a[0])
  }
  const good = (lines ?? []).filter(l => l.name.trim()),
    sum = sumLines(good.map(l => ({ price: n(l.price) }))),
    diff = total ? Math.round((n(total) - sum) * 100) / 100 : 0
  const live = new Set(lists.filter(l => !l.archived_at).map(l => l.id))
  const match = (name: string, used: Set<string>) =>
    items.find(
      i =>
        isShop(i) &&
        !i.completed &&
        can.state(i, who) &&
        live.has(i.list_id) &&
        !used.has(i.id) &&
        sameProduct(i.name, name),
    )
  const save = async () => {
    setSaving(true)
    try {
      const rid = crypto.randomUUID(),
        used = new Set<string>()
      const image_path = file ? await saveImage(eventId, 'tickets', await shrink(file)) : null
      await insert('receipts', {
        id: rid,
        event_id: eventId,
        store: store.trim(),
        purchased_at: date || null,
        total: total ? n(total) : sum || null,
        image_path,
        created_by: me.id,
      })
      let ticked = 0,
        added = 0
      const targets = new Map<string, string>()
      for (const l of good) {
        const m = l.skip ? undefined : match(l.name, used),
          price = n(l.price) || null
        if (m) {
          used.add(m.id)
          ticked++
          // Con unidades contables se apunta lo que dice el ticket; el resto cubre lo que faltaba
          const need = needsOf(m, facts).find(x => x.pending > 0) ?? needsOf(m, facts)[0],
            countable = ['ud', 'botella', 'lata', 'paquete', 'bolsa'].includes(need.unit),
            quantity = countable ? n(l.qty) || 1 : need.pending || 1
          await buy(m, { quantity, unit: need.unit, price, receipt_id: rid, surplus: quantity > need.pending })
          continue
        }
        const g = guess(l.name, 'comida'),
          key = category(g.category).food ? g.category : g.known ? g.category : 'comida'
        if (!targets.has(key)) targets.set(key, (await target(key)).id)
        const made = newItem({
          event_id: eventId,
          list_id: targets.get(key)!,
          name: l.name.trim(),
          icon: g.icon,
          category: key,
          quantity: n(l.qty) || 1,
          created_by: me.id,
          sort_order: Date.now() + added++,
        })
        await insert('items', made)
        await buy(made, { quantity: made.quantity, unit: unitKey(made.unit), price, receipt_id: rid })
      }
      toast(`Ticket guardado: ${ticked} de vuestras listas y ${added} nuevos`)
      const nx = queue.current.shift()
      setLeft(queue.current.length)
      if (nx) void open(nx)
      else r.push('/compra/?v=comprado')
    } catch {
      setErr('No se ha podido guardar el ticket. Inténtalo otra vez.')
    } finally {
      setSaving(false)
    }
  }
  const set = (id: number, p: Partial<Line>) => setLines(ls => ls!.map(l => (l.id === id ? { ...l, ...p } : l))),
    used = new Set<string>()
  return (
    <>
      <Header back title="Escanear ticket" sub="Haz una foto y convierte la compra en productos marcados." />
      <input
        ref={cam}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-label="Foto del ticket"
        onChange={pick}
      />
      <input
        ref={gal}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Elegir fotos de tickets"
        onChange={pick}
      />
      {!lines && !work && (
        <div className="mt-5 px-5 lg:px-0">
          <div className="tarjeta flex flex-col items-center p-7 text-center">
            <Icon3D e="🧾" size={96} />
            <p className="mt-3 max-w-xs text-gris">
              Ticket estirado, buena luz y ocupando casi toda la foto. Puedes elegir varios a la vez.
            </p>
            <div className="mt-5 w-full max-w-sm space-y-3">
              <Btn full className="min-h-14" onClick={() => cam.current?.click()}>
                <Camera size={20} />
                Hacer foto
              </Btn>
              <Btn kind="soft" full className="min-h-14" onClick={() => gal.current?.click()}>
                <Images size={20} />
                Elegir de la galería
              </Btn>
              <Btn
                kind="ghost"
                full
                onClick={() => {
                  setFile(null)
                  setUrl('')
                  setLines([{ id: ++seq.current, name: '', qty: '1', price: '' }])
                }}
              >
                Escribirlo a mano
              </Btn>
            </div>
          </div>
          <div className="mt-4">
            <Note>
              La lectura se hace dentro de tu móvil: no se envía a ningún servicio externo. La foto se guarda en vuestro
              plan privado.
            </Note>
          </div>
        </div>
      )}
      {url && (work || lines) && (
        <img
          data-ocupado
          src={url}
          alt="Foto del ticket"
          className="mx-auto mt-5 max-h-60 rounded-[20px] object-contain shadow-suave"
        />
      )}
      {work && (
        <div className="mx-5 mt-5 lg:mx-0" role="status">
          <p className="mb-2 text-center font-semibold">{work.t}</p>
          <Progress v={work.p} label="Lectura del ticket" />
        </div>
      )}
      {err && (
        <div role="alert" className="mx-5 mt-4 lg:mx-0">
          <Note tone="red">{err}</Note>
        </div>
      )}
      {lines && (
        <div data-ocupado className="mt-5 px-5 lg:px-0">
          {left > 0 && (
            <p className="mb-3 text-center text-sm font-semibold text-gris">Después de este quedan {left}</p>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Field label="Tienda">
              <input className="campo" value={store} maxLength={80} onChange={e => setStore(e.target.value)} />
            </Field>
            <Field label="Fecha">
              <input type="date" className="campo" value={date} onChange={e => setDate(e.target.value)} />
            </Field>
            <Field label="Total del ticket (€)">
              <input
                className="campo"
                inputMode="decimal"
                value={total}
                onChange={e => setTotal(e.target.value.replace(/[^\d.,]/g, ''))}
              />
            </Field>
          </div>
          <h2 className="mt-6 mb-2 text-[19px] font-bold">Revisa los productos</h2>
          <ul className="tarjeta divide-y divide-borde/70">
            {lines.map(l => {
              const m = l.name.trim() ? match(l.name, used) : undefined
              if (m && !l.skip) used.add(m.id)
              return (
                <li key={l.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Icon3D e={guess(l.name || 'x', 'comida').icon} size={34} />
                    <input
                      aria-label="Producto"
                      className="min-h-11 min-w-0 flex-1 rounded-xl bg-marfil px-3 font-semibold"
                      value={l.name}
                      maxLength={120}
                      placeholder="Producto"
                      onChange={e => set(l.id, { name: e.target.value })}
                    />
                    <button
                      type="button"
                      aria-label={`Quitar ${l.name || 'línea'}`}
                      className="grid size-11 place-items-center text-gris"
                      onClick={() => setLines(lines.filter(x => x.id !== l.id))}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 pl-[42px] text-sm">
                    <input
                      aria-label="Cantidad"
                      inputMode="decimal"
                      className="min-h-11 w-16 rounded-xl bg-marfil px-2 text-center"
                      value={l.qty}
                      onChange={e => set(l.id, { qty: e.target.value.replace(/[^\d.,]/g, '') })}
                    />
                    <span className="text-gris">ud</span>
                    <input
                      aria-label="Precio"
                      inputMode="decimal"
                      className="min-h-11 w-20 rounded-xl bg-marfil px-2 text-right"
                      value={l.price}
                      placeholder="0,00"
                      onChange={e => set(l.id, { price: e.target.value.replace(/[^\d.,]/g, '') })}
                    />
                    <span className="text-gris">€</span>
                    {m && (
                      <label className="ml-auto flex min-h-11 items-center gap-2 text-right text-[13px] leading-tight font-semibold text-pino">
                        <input
                          type="checkbox"
                          className="size-5 accent-granate"
                          checked={!l.skip}
                          onChange={e => set(l.id, { skip: !e.target.checked })}
                        />
                        {l.skip ? `No marcar «${m.name}»` : `Marcará «${m.name}»`}
                      </label>
                    )}
                  </div>
                </li>
              )
            })}
            <li>
              <button
                type="button"
                className="flex min-h-14 w-full items-center justify-center gap-2 font-semibold text-granate"
                onClick={() => setLines([...lines, { id: ++seq.current, name: '', qty: '1', price: '' }])}
              >
                <Plus size={18} />
                Añadir línea
              </button>
            </li>
          </ul>
          {Math.abs(diff) > 0.01 && good.length > 0 && (
            <div className="mt-3">
              <Note>
                Los productos suman {euro(sum)} y el ticket dice {euro(n(total))}.{' '}
                {diff > 0 ? 'Puede que falte alguna línea.' : 'Puede que sobre alguna línea o haya un descuento.'}
              </Note>
            </div>
          )}
        </div>
      )}
      {lines && (
        <ActionBar label="Suma" value={euro(sum)}>
          <Btn
            kind="soft"
            onClick={() => {
              queue.current = []
              setLeft(0)
              setLines(null)
              setErr('')
              setUrl('')
            }}
          >
            Descartar
          </Btn>
          <Btn disabled={!good.length || saving} onClick={() => void save()}>
            {saving ? 'Guardando…' : `Guardar ${good.length}`}
          </Btn>
        </ActionBar>
      )}
    </>
  )
}
function Saved({ id }: { id: string }) {
  const r = useRouter(),
    { me, nameOf, toast } = usePlan(),
    t = useRows('receipts').find(x => x.id === id),
    items = useRows('items').filter(i => i.receipt_id === id),
    url = useImage(t?.image_path),
    [edit, setEdit] = useState<Item | null>(null)
  if (!t)
    return (
      <>
        <Header back="/compra/?v=comprado" title="Ticket" />
        <div className="mt-6">
          <Empty e="🧾" title="Este ticket ya no está" />
        </div>
      </>
    )
  return (
    <>
      <Header
        back
        title={t.store || 'Ticket'}
        sub={`${t.purchased_at?.split('-').reverse().join('/') ?? 'Sin fecha'} · Guardado por ${nameOf(t.created_by)}`}
        actions={
          (me.role === 'owner' || t.created_by === me.id) && (
            <RoundBtn
              label="Eliminar ticket"
              onClick={() => {
                void remove('receipts', id)
                toast('Ticket eliminado. Los productos siguen en las listas', {
                  undo: () => void restore('receipts', id),
                })
                r.push('/compra/?v=comprado')
              }}
            >
              <Trash2 size={19} />
            </RoundBtn>
          )
        }
      />
      {t.image_path && (
        <div className="mx-5 mt-4 lg:mx-0">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer">
              <img src={url} alt="Ticket original" className="mx-auto max-h-96 rounded-[20px] shadow-suave" />
            </a>
          ) : (
            <p className="py-8 text-center text-gris">Cargando la foto…</p>
          )}
        </div>
      )}
      <div className="mx-5 mt-5 flex justify-between text-lg font-bold lg:mx-0">
        <span>{items.length} productos</span>
        <span>{euro(t.total ?? sumLines(items))}</span>
      </div>
      <div className="mt-2 px-5 lg:px-0">
        <ul className="tarjeta overflow-hidden">
          {items.map(i => (
            <ItemRow key={i.id} item={i} onEdit={() => setEdit(i)} />
          ))}
        </ul>
      </div>
      <ItemSheet open={!!edit} item={edit} onClose={() => setEdit(null)} />
    </>
  )
}
