/** Campanas sintetizadas: no dependen de archivos ni de conexión. */
let ctx: AudioContext | null = null
export async function unlockAudio() {
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') await ctx.resume().catch(() => {})
  return ctx.state === 'running'
}
export const audioReady = () => ctx?.state === 'running'
export function bell(freq = 440, at = 0, vol = 0.5, dur = 3) {
  if (!ctx) return
  const t = ctx.currentTime + at,
    out = ctx.createGain()
  out.gain.value = vol
  out.connect(ctx.destination)
  for (const [r, g, d] of [
    [0.5, 0.5, 1],
    [1, 1, 0.9],
    [1.19, 0.5, 0.6],
    [1.5, 0.35, 0.5],
    [2, 0.5, 0.45],
    [2.74, 0.25, 0.25],
    [4.1, 0.12, 0.12],
  ]) {
    const o = ctx.createOscillator(),
      a = ctx.createGain()
    o.frequency.value = freq * r
    a.gain.setValueAtTime(0, t)
    a.gain.linearRampToValueAtTime(g * 0.4, t + 0.006)
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur * d)
    o.connect(a).connect(out)
    o.start(t)
    o.stop(t + dur * d + 0.05)
  }
}
export function carillon() {
  ;[659, 523, 587, 392, 392, 587, 659, 523].forEach((f, i) => bell(f, i * 0.55 + (i > 3 ? 0.5 : 0), 0.7, 2.4))
  ;[784, 1047, 1319].forEach((f, i) => bell(f, 5.4 + i * 0.16, 0.6, 2))
}
export function tick() {
  bell(1400, 0, 0.16, 0.12)
}
export function pop() {
  bell(880, 0, 0.14, 0.3)
  bell(1320, 0.07, 0.14, 0.35)
}
export function diceHit(v: number) {
  if (!ctx) return
  const b = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate),
    d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 6
  const s = ctx.createBufferSource(),
    g = ctx.createGain(),
    f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = 1800
  g.gain.value = Math.min(0.9, v)
  s.buffer = b
  s.connect(f).connect(g).connect(ctx.destination)
  s.start()
}
