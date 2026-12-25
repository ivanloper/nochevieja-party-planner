import { defineConfig } from '@playwright/test'
import { executable, gpu } from './scripts/browser.mjs'
// Requiere Supabase local en marcha (npx supabase start) y la versión de pruebas compilada (npm run build:test). Nunca usa los datos reales.
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global.ts',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3127',
    viewport: { width: 390, height: 844 },
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    permissions: ['camera', 'clipboard-read', 'clipboard-write'],
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: executable(),
      args: [...gpu, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    port: 3127,
    env: { PORT: '3127', OUT_DIR: 'out-test' },
    reuseExistingServer: false,
  },
})
