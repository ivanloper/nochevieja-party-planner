import { NEW_YEAR } from '@/party.config'
export const sp = (q: string) => 'https://open.spotify.com/search/' + encodeURIComponent(q)
export const yt = (q: string) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q)
export const MOMENTS = [
  {
    icon: '🧳',
    time: 'Llegada',
    title: 'Llegada al apartamento',
    text: 'Algo ligero para abrir maletas y ventanas.',
    q: 'indie pop español buen rollo',
  },
  {
    icon: '🍳',
    time: 'Cocina',
    title: 'Preparación de la cena',
    text: 'Funk y soul: se cocina mejor bailando.',
    q: 'funk soul cocinar playlist',
  },
  {
    icon: '🍽️',
    time: 'Cena',
    title: 'Cena y sobremesa',
    text: 'Volumen bajo para poder contarse el año.',
    q: 'cena navidad jazz bossa',
  },
  {
    icon: '✨',
    time: 'Previa',
    title: 'Previa de medianoche',
    text: 'Vamos subiendo: todos en pie.',
    q: 'previa nochevieja éxitos',
  },
  {
    icon: '🔔',
    time: 'Campanadas',
    title: 'Campanadas',
    text: 'Aquí se baja la música y se sube la tele.',
    q: 'campanadas nochevieja puerta del sol',
  },
  {
    icon: '🪩',
    time: 'Fiesta',
    title: 'Fiesta después de las uvas',
    text: 'Sin tregua hasta que salga el sol.',
    q: `fiesta fin de año ${NEW_YEAR}`,
  },
]
export const STYLES = [
  ['💃', 'Éxitos españoles', 'éxitos españoles fiesta'],
  ['🎤', 'Pop internacional', 'pop hits party'],
  ['📼', 'Los 2000', 'fiesta años 2000 español'],
  ['🎛️', 'Electrónica', 'electronic party mix'],
  ['🕺', 'Dance', 'dance anthems party'],
  ['🔥', 'Reguetón y latina', 'reggaeton fiesta latina'],
  ['🏆', 'Clásicos de fiesta', 'clásicos de verbena y fiesta'],
] as const
