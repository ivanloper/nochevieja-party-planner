import type { Accommodation, Item, List, TimelineRow } from '@/lib/types'
import { guess } from '@/lib/icons'
import { ENTRY_DEFAULTS } from '@/lib/entries'
import { zonedToUtc, TZ } from '@/lib/time'
import { NEW_YEAR, OLD_YEAR, PARTY } from '@/party.config'
const L: [string, string, string, string, string[]][] = [
  [
    'Compra de comida',
    'La cena, el picoteo y el desayuno de Año Nuevo.',
    'comida',
    '🛒',
    [
      'Gambas peladas',
      'Ajo',
      'Aceite de oliva',
      'Queso brie',
      'Quesos variados',
      'Jamón',
      'Embutidos',
      'Salmón ahumado',
      'Queso crema',
      'Tostadas',
      'Pan',
      'Aceitunas',
      'Hummus',
      'Frutos secos',
      'Pasta',
      'Champiñones',
      'Limón',
      'Turrones',
      'Polvorones',
      'Chocolate',
    ],
  ],
  [
    'Bebidas y uvas',
    'Doce uvas por persona, y algunas de reserva.',
    'bebidas',
    '🍇',
    ['Uvas', 'Cava para el brindis', 'Agua', 'Refrescos', 'Zumo de naranja', 'Mosto sin alcohol', 'Hielo'],
  ],
  [
    'Ropa y looks',
    'Lo que te pondrás. Y algo rojo, si te apetece.',
    'ropa',
    '👗',
    ['Vestido o traje', 'Camisa', 'Zapatos de fiesta', 'Abrigo de invierno', 'Ropa interior roja', 'Pijama'],
  ],
  [
    'Apartamento y limpieza',
    'Lo que quizá no haya en la cocina, y lo de dejarlo como estaba.',
    'apartamento',
    '🏠',
    [
      'Bolsas de basura',
      'Papel de cocina',
      'Servilletas',
      'Lavavajillas',
      'Estropajo',
      'Vasos',
      'Film y papel de aluminio',
      'Cuchillo que corte bien',
    ],
  ],
  [
    'Cotillón y decoración',
    'Brillos, luces y mucho ruido.',
    'decoracion',
    '🎉',
    ['Cotillón', 'Guirnalda de luces', 'Globos', 'Serpentinas', 'Velas', 'Vasitos para las uvas'],
  ],
  [
    'Tecnología y música',
    'Que no falle nada a las 23:59.',
    'musica',
    '🔊',
    ['Altavoz', 'Cargador del móvil', 'Alargador', 'Playlist descargada', 'Comprobar que la tele tiene canales'],
  ],
  [
    'Neceser y objetos personales',
    'Pequeñas cosas que siempre se olvidan.',
    'neceser',
    '🧴',
    [
      'Cepillo de dientes',
      'Desodorante',
      'Botiquín',
      'Ibuprofeno',
      'DNI',
      'Tarjeta sanitaria',
      'Maquillaje',
      'Plancha del pelo',
    ],
  ],
  [
    'Pendientes de última hora',
    'Lo del mismo día 31.',
    'otros',
    '🧭',
    [
      'Confirmar la hora de llegada con el alojamiento',
      'Comprobar horario del supermercado',
      'Descargar rutas del mapa',
      'Preparar las uvas en vasitos',
      'Hacer las cuentas',
    ],
  ],
]
/** Solo esto se compra entre todos; el resto son recordatorios que cada cual tacha. */
const BUY = ['comida', 'bebidas', 'decoracion', 'apartamento']
export function buildSeed(eventId: string) {
  const uid = () => crypto.randomUUID(),
    at = new Date().toISOString()
  const lists: List[] = [],
    items: Item[] = []
  L.forEach(([name, description, category, icon, products], n) => {
    const id = uid()
    lists.push({
      id,
      event_id: eventId,
      name,
      description,
      category,
      icon,
      created_by: null,
      sort_order: n,
      archived_at: null,
    })
    products.forEach((p, k) => {
      const g = guess(p, category)
      items.push({
        ...ENTRY_DEFAULTS,
        entry_type: BUY.includes(category) ? 'product' : 'task',
        id: uid(),
        event_id: eventId,
        list_id: id,
        name: p,
        category: g.known && category !== 'otros' ? g.category : category,
        icon: g.icon,
        quantity: 1,
        unit: '',
        notes: '',
        assigned_to: null,
        completed: false,
        completed_by: null,
        completed_at: null,
        priority: 'normal',
        price: null,
        receipt_id: null,
        sort_order: k,
        created_by: null,
        created_at: at,
      })
    })
  })
  const stay = PARTY.stay
  const accommodation: Accommodation | null = stay && {
    id: uid(),
    event_id: eventId,
    name: stay.name,
    address: stay.address,
    phone: stay.phone,
    checkin_at: zonedToUtc(`${OLD_YEAR}-12-31T${stay.checkIn}`, TZ).toISOString(),
    checkout_at: zonedToUtc(`${NEW_YEAR}-01-01T${stay.checkOut}`, TZ).toISOString(),
  }
  const T: [string, string, string][] = [
    [`${OLD_YEAR}-12-31T16:00`, 'Llegada y reparto de habitaciones', '🔑'],
    [`${OLD_YEAR}-12-31T16:30`, 'Revisión del alojamiento', '🏠'],
    [`${OLD_YEAR}-12-31T17:00`, 'Compra de última hora', '🛒'],
    [`${OLD_YEAR}-12-31T19:00`, 'Preparación de la cena', '🍳'],
    [`${OLD_YEAR}-12-31T20:15`, 'Arreglo personal', '💄'],
    [`${OLD_YEAR}-12-31T21:30`, 'Cena', '🍽️'],
    [`${OLD_YEAR}-12-31T23:50`, 'Todos listos con las uvas', '🍇'],
    [`${NEW_YEAR}-01-01T00:00`, 'Campanadas', '🔔'],
    [`${NEW_YEAR}-01-01T00:15`, 'Fiesta', '🪩'],
    [`${NEW_YEAR}-01-01T10:30`, 'Descanso y recogida', '🧹'],
    [`${NEW_YEAR}-01-01T11:45`, 'Hora de salir', '🧳'],
  ]
  const timeline: TimelineRow[] = T.map(([t, title, icon]) => ({
    id: uid(),
    event_id: eventId,
    title,
    icon,
    notes: '',
    starts_at: zonedToUtc(t, TZ).toISOString(),
    done: false,
  }))
  return { lists, items, accommodation, timeline }
}
