/**
 * Todo lo que cambia de una fiesta a otra. Es el único archivo que hay que tocar para hacer tuya la app.
 * Everything that changes from one party to another. This is the only file you need to edit to make the app yours.
 */
export type Place = { name: string; address: string; icon: string; note?: string }
export type Clinic = { name: string; address: string; phone: string; phoneLabel?: string; sector?: string }
export type Stay = { name: string; address: string; phone: string; checkIn: string; checkOut: string }

type PartyConfig = {
  /** El año que se estrena con las campanadas. / The year that begins at midnight. */
  year: number
  name: string
  /** Nombre bajo el icono en el móvil: doce letras como mucho. / Label under the home-screen icon. */
  shortName: string
  tagline: string
  /** Zona horaria de la fiesta: la cuenta atrás es la misma para todos, estén donde estén. */
  timeZone: string
  /** Plazas del plan, contando a quien organiza (entre 1 y 60). */
  maxGuests: number
  /** Teléfono de emergencias de la pantalla «Mapa y ayuda». */
  emergencyNumber: string
  /** Colores de la barra del navegador y de la pantalla de carga. El resto está en src/app/globals.css */
  themeColor: string
  /** Alojamiento de partida. Con null se añade después, desde la app, y no queda escrito en el código. */
  stay: Stay | null
  /** Comercios y centros sanitarios cercanos. Las secciones vacías no se enseñan. */
  shops: Place[]
  clinics: Clinic[]
}

const year = 2027

export const PARTY: PartyConfig = {
  year,
  name: `Nochevieja ${year}`,
  shortName: `Fiesta ${year}`,
  tagline: 'Todo preparado. Nada olvidado. Una noche para disfrutar.',
  timeZone: 'Europe/Madrid',
  maxGuests: 20,
  emergencyNumber: '112',
  themeColor: '#fff8ec',
  stay: null,
  shops: [],
  clinics: [],
}

/** El año que se estrena y el que se despide. */
export const NEW_YEAR = PARTY.year
export const OLD_YEAR = PARTY.year - 1
