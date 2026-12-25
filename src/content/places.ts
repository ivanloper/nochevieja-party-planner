export const mapSearch = (q: string) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q)
export const mapRoute = (to: string, from?: string, mode = 'walking') =>
  'https://www.google.com/maps/dir/?api=1&destination=' +
  encodeURIComponent(to) +
  (from ? '&origin=' + encodeURIComponent(from) : '') +
  '&travelmode=' +
  mode
export const tel = (p: string) => 'tel:' + p.replace(/[^+\d]/g, '')
export const SEARCHES = [
  ['🛒', 'Supermercados', 'supermercados'],
  ['🏪', 'Tiendas de alimentación', 'tiendas de alimentación'],
  ['🌙', 'Abierto a última hora', 'supermercado 24 horas'],
  ['💊', 'Farmacias', 'farmacias'],
  ['🩹', 'Centros de salud', 'centro de salud'],
  ['🏥', 'Hospitales', 'hospital'],
] as const
