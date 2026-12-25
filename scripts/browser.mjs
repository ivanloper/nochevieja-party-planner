// Navegador para pruebas y renderizados: el de Playwright si está, o uno ya instalado.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium } from '@playwright/test'
export function executable() {
  if (fs.existsSync(chromium.executablePath())) return undefined
  const dir = path.join(os.homedir(), 'AppData/Local/ms-playwright')
  for (const d of fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter(d => d.startsWith('chromium-'))
        .sort()
        .reverse()
    : [])
    for (const s of ['chrome-win64', 'chrome-win']) {
      const f = path.join(dir, d, s, 'chrome.exe')
      if (fs.existsSync(f)) return f
    }
}

/** Con tarjeta gráfica en Windows; por software donde no la hay, como en la integración continua. */
export const gpu =
  process.platform === 'win32'
    ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
