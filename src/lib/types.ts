export type Id = string
export type Diet = 'omnivoro' | 'vegetariano'
export type Course = 'entrante' | 'principal' | 'postre'
export type Base = { id: Id; event_id: Id; created_at?: string; updated_at?: string; deleted_at?: string | null }

export type EventRow = {
  id: Id
  name: string
  event_date: string
  timezone: string
  accommodation_id: Id | null
  guest_count: number | null
  budget: number | null
  grape_reserve: number
  session_days?: number
  open_signup?: boolean
  max_members?: number
  trash_days?: number
  created_by?: Id
  created_at?: string
  updated_at?: string
}
export type Member = Base & {
  username?: string
  display_name: string
  avatar: string
  diet: Diet
  allergies: string
  role: 'owner' | 'member'
  joined_at?: string
  claimed_at?: string | null
  last_seen_at?: string | null
}
export type Accommodation = Base & {
  name: string
  address: string
  phone: string
  checkin_at: string | null
  checkout_at: string | null
}
export type List = Base & {
  name: string
  description: string
  category: string
  icon: string
  created_by: Id | null
  sort_order: number
  archived_at: string | null
}
export type Item = Base & {
  list_id: Id
  name: string
  category: string
  icon: string
  quantity: number
  unit: string
  notes: string
  assigned_to: Id | null
  completed: boolean
  completed_by: Id | null
  completed_at: string | null
  priority: 'normal' | 'alta'
  price: number | null
  receipt_id: Id | null
  sort_order: number
  created_by: Id | null
  description: string
  entry_type: EntryType
  owner_id: Id | null
  brand: string
  brand_alternatives: string
  shareable: boolean
  visibility: 'grupo' | 'privado'
  status: Status
  bought_quantity: number
  bought_brand: string
  location: string
  price_estimate: number | null
  paid_by: Id | null
  deleted_by?: Id | null
  version?: number
}
/** product: del catálogo compartido · bring: yo lo llevo · common: compra común · task: tarea */
export type EntryType = 'product' | 'bring' | 'common' | 'task'
export type Status =
  | 'llevare'
  | 'confirmado'
  | 'preparado'
  | 'llevado'
  | 'disponible'
  | 'pendiente'
  | 'asignado'
  | 'en_compra'
  | 'parcial'
  | 'comprado'
  | 'recibido'
  | 'hecho'
/** Cuánto de una petición queda cubierto por algo que otra persona lleva. */
export type Coverage = Base & { want_id: Id; supply_id: Id; quantity: number; confirmed_by: Id | null }
/** Lo que responde cada persona a un producto del catálogo: una por persona y producto. */
export type Response = Base & {
  item_id: Id
  member_id: Id
  response: 'quiero' | 'paso'
  quantity: number
  unit: string
  brand: string
  alternatives: string
  notes: string
}
export type PurchaseMember = Base & {
  item_id: Id
  member_id: Id
  status: 'invitado' | 'confirmado' | 'no_participa'
  quantity: number | null
}
export type Purchase = Base & {
  item_id: Id
  member_id: Id
  quantity: number
  unit: string
  price: number | null
  brand: string
  notes: string
  surplus: boolean
  receipt_id: Id | null
  bought_at: string
  delivered_at: string | null
}
export type Session = {
  id: Id
  event_id: Id
  member_id: Id
  auth_user_id: Id
  device_name: string
  created_at: string
  last_seen_at: string
  expires_at: string
  revoked_at: string | null
}
export type Poll = Base & { question: string; options: string[]; closed: boolean; created_by: Id | null }
export type PollVote = Base & { poll_id: Id; member_id: Id; choice: number }
export type Audit = {
  id: Id
  event_id: Id
  entry_id: Id
  entity: string
  reason: string
  owner_id: Id | null
  actor_id: Id | null
  action: string
  subject: string
  previous: Record<string, unknown>
  changes: Record<string, unknown>
  created_at: string
}
export type Receipt = Base & {
  store: string
  purchased_at: string | null
  total: number | null
  image_path: string | null
  created_by: Id | null
}
export type Ingredient = {
  name: string
  qty: number
  unit: string
  icon: string
  category?: string
  optional?: boolean
  match?: string[]
}
export type OwnRecipe = Base & {
  title: string
  description: string
  course: Course
  diet: Diet
  preparation_time: number
  difficulty: string
  servings: number
  ingredients: Ingredient[]
  instructions: string[]
  allergens: string[]
  image: string | null
  created_by: Id | null
}
export type OwnLook = Base & {
  gender: 'mujer' | 'hombre'
  title: string
  text: string
  items: string[]
  image_path: string | null
  created_by: Id | null
}
export type Playlist = Base & { title: string; url: string; created_by: Id | null }
export type MenuDish = Base & {
  recipe_key: string
  course: Course
  diet: Diet
  servings: number
  created_by: Id | null
}
export type TimelineRow = Base & { title: string; icon: string; notes: string; starts_at: string; done: boolean }
export type Photo = Base & { path: string; caption: string; challenge: string; created_by: Id | null }
export type Compliment = Base & { to_member: Id; from_member: Id | null; message: string }
export type Player = Base & { name: string; avatar: string; sort_order: number }
export type Roll = Base & {
  player_name: string
  mode: string
  dice: number
  player_number: number
  challenge: string
  result: 'pendiente' | 'hecho' | 'pasa'
}
export type Favorite = Base & { member_id: Id; kind: string; ref: string }
export type Activity = {
  id: Id
  event_id: Id
  member_id: Id | null
  verb: string
  subject: string
  icon: string
  created_at: string
}

export type Tables = {
  events: EventRow
  members: Member
  accommodation: Accommodation
  lists: List
  items: Item
  receipts: Receipt
  recipes: OwnRecipe
  looks: OwnLook
  playlists: Playlist
  menu_dishes: MenuDish
  timeline: TimelineRow
  photos: Photo
  compliments: Compliment
  game_players: Player
  game_rolls: Roll
  favorites: Favorite
  activity: Activity
  entry_coverage: Coverage
  polls: Poll
  poll_votes: PollVote
  responses: Response
  purchase_members: PurchaseMember
  purchases: Purchase
}
export type TableName = keyof Tables
/** Orden de subida: primero lo que otros registros referencian. */
export const SYNC_TABLES: TableName[] = [
  'events',
  'members',
  'accommodation',
  'lists',
  'receipts',
  'items',
  'responses',
  'purchase_members',
  'purchases',
  'entry_coverage',
  'polls',
  'poll_votes',
  'recipes',
  'looks',
  'playlists',
  'menu_dishes',
  'timeline',
  'photos',
  'compliments',
  'game_players',
  'game_rolls',
  'favorites',
  'activity',
]
