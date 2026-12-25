// Sirve out/ igual que un alojamiento real, con las cabeceras de public/_headers.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const port = Number(process.env.PORT ?? 3027),
  OUT = process.env.OUT_DIR ?? 'out',
  root = path.resolve(OUT)
const type = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  webp: 'image/webp',
  png: 'image/png',
  woff2: 'font/woff2',
  txt: 'text/plain; charset=utf-8',
  wasm: 'application/wasm',
  gz: 'application/octet-stream',
  ico: 'image/x-icon',
  jpg: 'image/jpeg',
  mp4: 'video/mp4',
  vtt: 'text/vtt; charset=utf-8',
}
// Solo la versión de pruebas puede hablar con el Supabase local
const local = process.env.OUT_DIR ? 'http://127.0.0.1:57321' : '',
  rules = []
for (const l of fs.readFileSync(path.join(OUT, '_headers'), 'utf8').split(/\r?\n/)) {
  if (/^\S/.test(l)) rules.push([new RegExp('^' + l.trim().replace(/[.]/g, '\\.').replace('*', '.*') + '$'), []])
  else if (l.trim()) {
    const [k, ...v] = l.trim().split(': ')
    rules
      .at(-1)[1]
      .push([
        k,
        local
          ? v.join(': ').replace('connect-src', `connect-src ${local} ${local.replace('http', 'ws')}`)
          : v.join(': '),
      ])
  }
}
http
  .createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0])
    let f = path.join(root, u)
    if (!f.startsWith(root)) {
      r.writeHead(400).end()
      return
    }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) {
      if (!u.endsWith('/')) {
        r.writeHead(308, { location: u + '/' }).end()
        return
      }
      f = path.join(f, 'index.html')
    }
    const ok = fs.existsSync(f)
    if (!ok) f = path.join(root, '404.html')
    for (const [re, h] of rules) if (re.test(u)) for (const [k, v] of h) r.setHeader(k, v)
    // Los reproductores de vídeo piden el archivo a trozos
    const size = fs.statSync(f).size,
      part = ok && /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? '')
    const start = part ? Number(part[1]) : 0,
      end = part && part[2] ? Math.min(Number(part[2]), size - 1) : size - 1
    if (start > end) {
      r.writeHead(416, { 'content-range': `bytes */${size}` }).end()
      return
    }
    r.writeHead(part ? 206 : ok ? 200 : 404, {
      'content-type': type[f.split('.').pop()] ?? 'application/octet-stream',
      'content-length': end - start + 1,
      'accept-ranges': 'bytes',
      ...(part ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}),
    })
    if (q.method === 'HEAD') r.end()
    else fs.createReadStream(f, { start, end }).pipe(r)
  })
  .listen(port, () => console.log('http://localhost:' + port))
