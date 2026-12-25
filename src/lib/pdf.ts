// PDF de texto (A4, Helvetica) sin librerías: funciona sin conexión y en cualquier móvil.
const W = 595,
  H = 842,
  M = 50,
  STEP = 15,
  PER_PAGE = Math.floor((H - M * 2 - 30) / STEP)
const CP1252: Record<string, number> = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95 }
const latin = (s: string) =>
  [...s.replace(/[–—]/g, '-')]
    .map(c => (CP1252[c] ? String.fromCharCode(CP1252[c]) : c.charCodeAt(0) < 256 && c.length === 1 ? c : ''))
    .join('')
const esc = (s: string) => latin(s).replace(/[\\()]/g, '\\$&')
const wrap = (l: string, n = 92) => {
  const out: string[] = []
  let rest = l
  while (rest.length > n) {
    const cut = rest.lastIndexOf(' ', n)
    const at = cut > n / 2 ? cut : n
    out.push(rest.slice(0, at))
    rest = '    ' + rest.slice(at).trimStart()
  }
  return [...out, rest]
}

export function textPdf(title: string, lines: string[]): Uint8Array<ArrayBuffer> {
  const all = lines.flatMap(l => wrap(l)),
    pages: string[][] = []
  for (let i = 0; i < Math.max(1, all.length); i += PER_PAGE) pages.push(all.slice(i, i + PER_PAGE))
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ]
  pages.forEach((p, i) => {
    const body = `BT /F2 16 Tf ${M} ${H - M} Td (${esc(title)}) Tj /F1 11 Tf 0 -30 Td ${STEP} TL ${p.map(l => `(${esc(l)}) Tj T*`).join(' ')} ET`
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
      `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
    )
  })
  let out = '%PDF-1.4\n'
  const at = objects.map((o, i) => {
    const start = out.length
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
    return start
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Uint8Array.from(out, c => c.charCodeAt(0))
}
