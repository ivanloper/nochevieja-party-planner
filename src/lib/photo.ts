import { NEW_YEAR } from '@/party.config'
/** Composición de las fotos navideñas. Todo ocurre en el móvil. */
export type FrameKey = 'guirnalda' | 'muerdago' | 'bolas' | 'dorado' | 'nieve' | 'ninguno'
export const FRAMES: { key: FrameKey; title: string }[] = [
  { key: 'guirnalda', title: 'Guirnalda' },
  { key: 'muerdago', title: 'Muérdago' },
  { key: 'bolas', title: 'Bolas' },
  { key: 'dorado', title: 'Dorado' },
  { key: 'nieve', title: 'Nevada' },
  { key: 'ninguno', title: 'Sin marco' },
]
export type Sticker = { id: number; src: string; x: number; y: number; w: number; rot: number }
export const STICKERS: { name: string; src: string; y: number; w: number }[] = [
  { name: 'Gorro de Papá Noel', src: '/disfraz/gorro.webp', y: 0.2, w: 0.42 },
  { name: 'Astas de reno', src: '/disfraz/astas.webp', y: 0.2, w: 0.46 },
  { name: `Gafas ${NEW_YEAR}`, src: '/disfraz/gafas.webp', y: 0.36, w: 0.42 },
  { name: 'Gorro de elfo', src: '/disfraz/elfo.webp', y: 0.2, w: 0.4 },
  { name: 'Barba blanca', src: '/disfraz/barba.webp', y: 0.52, w: 0.4 },
  { name: 'Nariz de reno', src: '/disfraz/nariz.webp', y: 0.42, w: 0.1 },
  ...(
    [
      ['Copas', '1f942'],
      ['Uvas', '1f347'],
      ['Muñeco de nieve', '26c4'],
      ['Árbol', '1f384'],
      ['Bola de espejos', '1faa9'],
      ['Beso', '1f48b'],
      ['Brillos', '2728'],
      ['Regalo', '1f381'],
      ['Fuego', '1f525'],
      ['Estrella', '2b50'],
    ] as const
  ).map(([name, c]) => ({ name, src: `/icons/${c}.webp`, y: 0.72, w: 0.2 })),
]
const cache = new Map<string, Promise<HTMLImageElement>>()
export function load(src: string) {
  if (!cache.has(src)) {
    const p = new Promise<HTMLImageElement>((r, j) => {
      const i = new Image()
      i.onload = () => r(i)
      i.onerror = () => {
        cache.delete(src)
        j(new Error(src))
      }
      i.src = src
    })
    cache.set(src, p)
  }
  return cache.get(src)!
}
const font = (g: CanvasRenderingContext2D, w: number, s: number) => {
  g.font = `${w} ${s}px ${getComputedStyle(document.body).fontFamily}`
}
function text(
  g: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  size: number,
  max: number,
  color: string,
  shadow = true,
) {
  let s = size
  font(g, 800, s)
  while (g.measureText(t).width > max && s > 26) {
    s -= 2
    font(g, 800, s)
  }
  const words = t.split(' '),
    lines: string[] = []
  let l = ''
  for (const w of words) {
    if (l && g.measureText(l + ' ' + w).width > max) {
      lines.push(l)
      l = w
    } else l = l ? l + ' ' + w : w
  }
  lines.push(l)
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.fillStyle = color
  if (shadow) {
    g.shadowColor = 'rgba(0,0,0,.55)'
    g.shadowBlur = 18
    g.shadowOffsetY = 3
  }
  lines.slice(-3).forEach((v, i, a) => g.fillText(v, x, y - (a.length - 1 - i) * s * 1.12))
  g.shadowColor = 'transparent'
  g.shadowBlur = 0
  g.shadowOffsetY = 0
}
const fade = (g: CanvasRenderingContext2D, W: number, H: number, c = '60,4,16') => {
  const s = g.createLinearGradient(0, H * 0.72, 0, H)
  s.addColorStop(0, `rgba(${c},0)`)
  s.addColorStop(1, `rgba(${c},.82)`)
  g.fillStyle = s
  g.fillRect(0, H * 0.72, W, H * 0.28)
}
const hole = (
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  m: number,
  bottom: number,
  r: number,
  color: string,
) => {
  g.fillStyle = color
  g.beginPath()
  g.rect(0, 0, W, H)
  g.roundRect(m, m, W - 2 * m, H - m - bottom, r)
  g.fill('evenodd')
}
export async function drawFrame(g: CanvasRenderingContext2D, W: number, H: number, key: FrameKey, caption: string) {
  if (key === 'ninguno') {
    if (caption) {
      fade(g, W, H, '0,0,0')
      text(g, caption, W / 2, H - 80, 62, W - 140, '#fff')
    }
    return
  }
  const [gar, mue, bola] = await Promise.all(['/guirnalda.webp', '/muerdago.webp', '/bola.webp'].map(load))
  const garland = (y: number, h: number) => {
    const w = (h * gar.width) / gar.height,
      n = Math.ceil(W / w / 2) + 1
    for (let i = -n; i <= n; i++) g.drawImage(gar, W / 2 - w / 2 + i * w, y, w, h)
  }
  if (key === 'guirnalda') {
    fade(g, W, H)
    garland(-10, 290)
    text(g, caption, W / 2, H - 84, 84, W - 120, '#fff')
  }
  if (key === 'muerdago') {
    hole(g, W, H, 40, 210, 44, '#fff8ec')
    g.drawImage(mue, W / 2 - 200, -46, 400, 400)
    text(g, caption, W / 2, H - 78, 72, W - 120, '#b5283d', false)
  }
  if (key === 'bolas') {
    hole(g, W, H, 34, 200, 40, '#8c1b2e')
    ;[
      [0.12, 0.04, 200],
      [0.35, -0.005, 160],
      [0.67, -0.01, 170],
      [0.89, 0.03, 205],
    ].forEach(([x, y, w]) => {
      const h = (w * bola.height) / bola.width,
        cy = H * y
      g.strokeStyle = '#d9b66f'
      g.lineWidth = 4
      g.beginPath()
      g.moveTo(W * x, 0)
      g.lineTo(W * x, cy + h * 0.12)
      g.stroke()
      g.drawImage(bola, W * x - w / 2, cy, w, h)
    })
    text(g, caption, W / 2, H - 76, 72, W - 120, '#f6dcae', false)
  }
  if (key === 'dorado') {
    fade(g, W, H, '20,8,6')
    const s = g.createLinearGradient(0, 0, W, H)
    ;['#f6e2b4', '#b98a3d', '#f8e8c2', '#a97a2f', '#f3dba6'].forEach((c, i) => s.addColorStop(i / 4, c))
    g.strokeStyle = s
    g.lineWidth = 16
    g.strokeRect(34, 34, W - 68, H - 68)
    g.lineWidth = 4
    g.strokeRect(58, 58, W - 116, H - 116)
    text(g, caption, W / 2, H - 116, 84, W - 200, '#f6dfa9')
  }
  if (key === 'nieve') {
    fade(g, W, H, '20,45,70')
    g.fillStyle = '#fff'
    for (let i = 0; i < 110; i++) {
      const x = (i * 397) % W,
        y = (i * 733) % H,
        r = 3 + ((i * 7) % 9)
      g.globalAlpha = 0.45 + (i % 5) * 0.1
      g.beginPath()
      g.arc(x, y, r, 0, 7)
      g.fill()
    }
    g.globalAlpha = 1
    for (const [o, c] of [
      [0, '#dfeaf3'],
      [38, '#fff'],
    ] as const) {
      g.fillStyle = c
      g.beginPath()
      g.moveTo(0, H)
      for (let x = 0; x <= W; x += 12) g.lineTo(x, H - 96 + o + Math.sin(x / 150 + o) * 24 + Math.sin(x / 61) * 9)
      g.lineTo(W, H)
      g.fill()
    }
    text(g, caption, W / 2, H - 156, 80, W - 120, '#fff')
  }
}
export async function compose(
  base: CanvasImageSource,
  W: number,
  H: number,
  frame: FrameKey,
  caption: string,
  stickers: Sticker[],
) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.drawImage(base, 0, 0, W, H)
  await drawFrame(g, W, H, frame, caption)
  for (const s of stickers) {
    const i = await load(s.src),
      w = s.w * W,
      h = (w * i.height) / i.width
    g.save()
    g.translate(s.x * W, s.y * H)
    g.rotate((s.rot * Math.PI) / 180)
    g.drawImage(i, -w / 2, -h / 2, w, h)
    g.restore()
  }
  return new Promise<Blob>((r, j) =>
    c.toBlob(b => (b ? r(b) : j(new Error('No se ha podido crear la imagen'))), 'image/jpeg', 0.9),
  )
}
/** Recorta al centro como object-fit: cover, con espejo opcional para la cámara frontal. */
export function crop(src: CanvasImageSource, sw: number, sh: number, W: number, H: number, mirror: boolean) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!,
    k = Math.max(W / sw, H / sh),
    w = sw * k,
    h = sh * k
  if (mirror) {
    g.translate(W, 0)
    g.scale(-1, 1)
  }
  g.drawImage(src, (W - w) / 2, (H - h) / 2, w, h)
  return c
}
export const canShare = () => {
  try {
    return !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] })
  } catch {
    return false
  }
}
/** Reduce una foto antes de guardarla: 1600 px como mucho, con la orientación ya aplicada. */
export async function shrink(f: Blob) {
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' }),
    k = Math.min(1, 1600 / Math.max(b.width, b.height)),
    c = document.createElement('canvas')
  c.width = b.width * k
  c.height = b.height * k
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height)
  b.close()
  return new Promise<Blob>(r => c.toBlob(x => r(x!), 'image/jpeg', 0.78))
}
