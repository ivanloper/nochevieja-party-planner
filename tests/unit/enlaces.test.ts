import { describe, expect, it } from 'vitest'
import { webUrl } from '@/lib/link'

describe('el enlace de una playlist', () => {
  it('se guarda tal cual si ya es una dirección web', () => {
    expect(webUrl('  https://open.spotify.com/playlist/abc?si=1 ')).toBe('https://open.spotify.com/playlist/abc?si=1')
  })
  it('admite pegarlo sin el https://', () => {
    expect(webUrl('youtu.be/abc123')).toBe('https://youtu.be/abc123')
  })
  it('saca el enlace de un texto compartido desde el móvil', () => {
    expect(webUrl('Escucha esta playlist https://open.spotify.com/playlist/abc')).toBe(
      'https://open.spotify.com/playlist/abc',
    )
  })
  it('rechaza lo que no es una web', () => {
    for (const x of ['', 'javascript:alert(1)', 'data:text/html,hola', 'mi playlist', 'ftp://sitio.com/a'])
      expect(webUrl(x)).toBeNull()
  })
})
