import type { Metadata, Viewport } from 'next'
import { Bodoni_Moda, Inter } from 'next/font/google'
import './globals.css'
import { AppProvider } from '@/components/app'
import { PARTY } from '@/party.config'
const inter = Inter({ subsets: ['latin', 'latin-ext'], variable: '--font-inter', display: 'swap' })
const bodoni = Bodoni_Moda({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600'],
  variable: '--font-bodoni',
  display: 'swap',
})
export const metadata: Metadata = {
  title: { default: PARTY.name, template: `%s · ${PARTY.name}` },
  description: PARTY.tagline,
  applicationName: PARTY.name,
  manifest: '/manifest.webmanifest',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
  icons: { icon: '/favicon-48.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: PARTY.shortName, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
}
export const viewport: Viewport = {
  themeColor: PARTY.themeColor,
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} ${bodoni.variable}`}>
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  )
}
