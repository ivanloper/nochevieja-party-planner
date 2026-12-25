// Abre la escena en un navegador con tarjeta gráfica y devuelve funciones para fotografiarla.
import http from 'node:http'
import { rolldown } from 'rolldown'
import { chromium } from '@playwright/test'
import { executable, gpu } from '../browser.mjs'

export async function lab({ width, height, overlay = '', ...shot }) {
  const bundle = await rolldown({ input: 'scripts/render/studio.ts', platform: 'browser' })
  const { output } = await bundle.generate({ format: 'iife', name: 'studio' })
  const html = `<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}body{width:${width}px;height:${height}px;overflow:hidden;background:#080d1c}canvas{position:absolute;inset:0}</style><canvas></canvas>${overlay}<script>${output[0].code.replaceAll('</script', '<\\/script')}</script>`
  const server = http.createServer((_, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(html)).listen(0)
  const browser = await chromium.launch({
    executablePath: executable(),
    args: [...gpu, '--force_high_performance_gpu'],
  })
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', e => console.error('Error en la página:', e.message))
  page.on('console', m => m.type() === 'error' && console.error(m.text()))
  await page.goto('http://localhost:' + server.address().port)
  await page.evaluate(s => window.setup(s), { width, height, ...shot })
  await page.evaluate(() => document.fonts.ready)
  return {
    page,
    frame: (elapsed, time, passes, ...rest) => page.evaluate(a => window.frame(...a), [elapsed, time, passes, ...rest]),
    shoot: options => page.screenshot(options),
    close: async () => (await browser.close(), server.close()),
  }
}
