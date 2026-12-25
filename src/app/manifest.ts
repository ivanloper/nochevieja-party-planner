import type { MetadataRoute } from 'next'
import { PARTY } from '@/party.config'

export const dynamic = 'force-static'

const icon = { src: '/icon-192.png', sizes: '192x192', type: 'image/png' }
const shortcut = (name: string, url: string) => ({ name, url, icons: [icon] })

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: PARTY.name,
    short_name: PARTY.shortName,
    description: PARTY.tagline,
    lang: 'es',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: PARTY.themeColor,
    theme_color: PARTY.themeColor,
    categories: ['lifestyle', 'food', 'social'],
    icons: [
      { ...icon, purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      shortcut('Mis listas', '/listas/'),
      shortcut('Escanear ticket', '/tickets/'),
      shortcut('Juegos y retos', '/juegos/'),
      shortcut('Fotos navideñas', '/fotos/'),
    ],
  }
}
