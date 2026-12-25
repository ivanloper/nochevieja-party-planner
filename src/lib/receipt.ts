export type ReceiptLine = { name: string; qty: number; price: number }
export type ParsedReceipt = { store: string; date: string | null; total: number | null; lines: ReceiptLine[] }
const STORES: [RegExp, string][] = [
  [/mercadona/i, 'Mercadona'],
  [/carrefour/i, 'Carrefour'],
  [/\blidl\b/i, 'Lidl'],
  [/\baldi\b/i, 'Aldi'],
  [/consum\b/i, 'Consum'],
  [/\bdia\b(?!.*\d{2}[/:])/i, 'Dia'],
  [/eroski/i, 'Eroski'],
  [/alcampo/i, 'Alcampo'],
  [/masymas|mas y mas/i, 'masymas'],
  [/el corte ingl|hipercor|supercor/i, 'El Corte Inglés'],
  [/\bspar\b/i, 'Spar'],
  [/ahorram/i, 'Ahorramas'],
]
const SKIP =
  /\b(sub ?total|total|i\.?v\.?a|tarjeta|efectivo|cambio|entregado|base imp|cuota|importe|visa|mastercard|n\.?i\.?f|c\.?i\.?f|factura|tel[eé]?f?|fecha|cajer|gracias|puntos|ahorro|operaci[oó]n|autoriz|a pagar|devoluc|p\. ?unit|descripci[oó]n|art[ií]culos|horario|descuento|dto|cup[oó]n)\b/i
const PRICE = /(-?\d{1,4})\s?[.,]\s?(\d{2})(?!\d)/g
const num = (m: RegExpMatchArray) => Number(m[1] + '.' + m[2])
const tidy = (s: string) => {
  const t = s
    .replace(/[|_*~«»"“”=]+/g, ' ')
    .replace(/^[\s.,:;\-–]+|[\s.,:;\-–xX€]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : ''
}
/** Interpreta el texto de un ticket español. Es una ayuda: el usuario siempre revisa antes de guardar. */
export function parseReceipt(text: string): ParsedReceipt {
  const raw = text
    .split(/\r?\n/)
    .map(l =>
      l
        .replace(/[€£]/g, ' ')
        .replace(/(\d)[oO](?=[,.\d])/g, '$10')
        .trim(),
    )
    .filter(Boolean)
  const store = STORES.find(([r]) => raw.slice(0, 12).some(l => r.test(l)))?.[1] ?? ''
  const d = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2}|\d{2})\b/)
  const date =
    d && +d[2] >= 1 && +d[2] <= 12 && +d[1] >= 1 && +d[1] <= 31
      ? `${d[3].length === 2 ? '20' + d[3] : d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`
      : null
  let total: number | null = null
  const lines: ReceiptLine[] = []
  let pendingName = '',
    pendingQty = 1
  for (const l of raw) {
    const prices = [...l.matchAll(PRICE)]
    if (/\btotal\b|a pagar/i.test(l) && !/sub ?total/i.test(l) && prices.length) {
      total = num(prices[prices.length - 1])
      if (lines.length) break
      continue
    }
    if (
      SKIP.test(l) ||
      /\d{1,2}:\d{2}/.test(l) ||
      /\d{9,}/.test(l) ||
      /\b(calle|c\/|avda|avenida|s\.?a\.?$|s\.?l\.?$)/i.test(l)
    ) {
      pendingName = ''
      continue
    }
    const qtyLead = l.match(/^(\d{1,2})\s*(?:x|ud\w*\.?|\s)\s*(?=[a-záéíóúñ]{2,})/i)
    if (!prices.length) {
      const n = tidy(qtyLead ? l.slice(qtyLead[0].length) : l)
      if (/[a-záéíóúñ]{3,}/i.test(n)) {
        pendingName = n
        pendingQty = qtyLead ? +qtyLead[1] : 1
      } else pendingName = ''
      continue
    }
    const price = num(prices[prices.length - 1])
    let name = tidy(l.slice(qtyLead ? qtyLead[0].length : 0, prices[0].index))
    // «0,512 kg 1,99 €/kg 1,02» o «2 x 1,20 2,40»: detalle de la línea anterior
    const weight = l.match(/^(\d{1,2}[.,]\d{3})\s*kg/i),
      mult = l.match(/^(\d{1,2})\s*(?:ud\w*)?\s*[xX*]\s*\d/)
    if (weight || mult || !/[a-záéíóúñ]{3,}/i.test(name)) {
      const q = weight ? Number(weight[1].replace(',', '.')) : mult ? +mult[1] : pendingQty
      if (pendingName) {
        lines.push({ name: pendingName, qty: q, price })
        pendingName = ''
      } else if (mult && lines.length) {
        lines[lines.length - 1].qty = +mult[1]
        if (prices.length > 1) lines[lines.length - 1].price = price
      }
      continue
    }
    name = name.replace(/\s+\d+[.,]\d{3}\s*kg.*$/i, '')
    if (price <= 0 || price > 2000) continue
    const post = l.match(/[xX]\s*(\d{1,2})\s+\d{1,4}[.,]\d{2}/)
    lines.push({ name, qty: qtyLead ? +qtyLead[1] : post ? +post[1] : 1, price })
    pendingName = ''
  }
  return { store, date, total, lines }
}
export const sumLines = (l: { price: number | null }[]) =>
  Math.round(l.reduce((s, x) => s + (x.price ?? 0), 0) * 100) / 100

/** Prepara la foto: escala de grises, contraste y tamaño adecuado para leer texto pequeño. */
export async function prepareForOcr(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(2.5, Math.max(0.3, 1500 / bmp.width), Math.sqrt(9e6 / (bmp.width * bmp.height)))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  const im = x.getImageData(0, 0, c.width, c.height),
    p = im.data,
    h = new Uint32Array(256)
  for (let i = 0; i < p.length; i += 4) {
    const g = (p[i] * 77 + p[i + 1] * 150 + p[i + 2] * 29) >> 8
    p[i] = g
    h[g]++
  }
  const n = p.length / 4
  let lo = 0,
    hi = 255,
    a = 0
  while (a < n * 0.02) a += h[lo++]
  a = 0
  while (a < n * 0.3) a += h[hi--]
  const f = 255 / Math.max(20, hi - lo)
  for (let i = 0; i < p.length; i += 4) {
    const v = Math.max(0, Math.min(255, (p[i] - lo) * f))
    p[i] = p[i + 1] = p[i + 2] = v
  }
  x.putImageData(im, 0, 0)
  return c
}
export async function readReceipt(file: Blob, onProgress: (p: number, label: string) => void): Promise<ParsedReceipt> {
  const [{ createWorker, PSM }, canvas] = await Promise.all([import('tesseract.js'), prepareForOcr(file)])
  const base = location.origin + '/ocr'
  const w = await createWorker('spa', 1, {
    workerPath: base + '/worker.min.js',
    corePath: base,
    langPath: base,
    workerBlobURL: false,
    logger: m =>
      onProgress(
        m.status === 'recognizing text' ? 0.2 + m.progress * 0.8 : 0.1,
        m.status === 'recognizing text' ? 'Leyendo productos…' : 'Preparando el lector…',
      ),
  })
  try {
    await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN, preserve_interword_spaces: '1' })
    return parseReceipt((await w.recognize(canvas)).data.text)
  } finally {
    await w.terminate()
  }
}
