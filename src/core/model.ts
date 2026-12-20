// Time is always an integer number of seconds after 06:00 local time.
// World positions use metres, +X toward packing, +Z toward the yard, +Y up.
export const END = 12 * 3600
export const LOAD_CUTOFF = 120
export const START_HOUR = 6
export const DEFAULT_SEED = 20261219
export const SERVICES = ['Express', 'Standard', 'Economy'] as const
export type Service = typeof SERVICES[number]
export const SERVICE_COLORS: Record<Service, string> = {
  Express: '#fc9160', Standard: '#61a7fa', Economy: '#43d6b1',
}
export const ZONES = {
  receiving: 'Nhận hàng', storage: 'Lưu trữ', pack: 'Đóng gói',
  shipping: 'Xuất hàng', yard: 'Bãi xe',
}
export type Zone = keyof typeof ZONES
export type View = Zone | 'overview'
export type Layer = 'none' | 'pick' | 'traffic' | 'wait'
export const POLICIES = ['fifo','edd','cap80'] as const
export type Policy = typeof POLICIES[number]
export const POLICY_LABEL:Record<Policy,string>={
  fifo:'Đến trước, làm trước', edd:'Hạn sớm làm trước', cap80:'Hạn ưu tiên tối đa 80 phút',
}
export type Config = { pickers: number; tables: number; capacity: number; policy: Policy }
export const BASE: Config = { pickers: 9, tables: 4, capacity: 68, policy: 'fifo' }
export const pad = (value: number, n = 2) => String(value).padStart(n, '0')
export function clock(t: number, seconds = false) {
  if (!Number.isFinite(t)) return '—'
  const n = Math.floor(t)
  return pad(START_HOUR + Math.floor(n / 3600)) + ':' + pad(Math.floor(n / 60) % 60) + (seconds ? ':' + pad(n % 60) : '')
}
export function parseShiftClock(value:string) {
  if(!/^([01]\d):[0-5]\d(:[0-5]\d)?$/.test(value))return null
  const [h,m,s=0]=value.split(':').map(Number)
  const t=(h-START_HOUR)*3600+m*60+s
  return t>=0 && t<=END?t:null
}
export function clamp(x: number, a: number, b: number) { return Math.max(a, Math.min(x, b)) }
export const aisleX = (a: number) => -18.5 + a * 4.25
export const bayZ = (b: number) => -18.9 + b * 2.38 + (b >= 4 ? 2.4 : 0)
export const depotX = (p: number) => -18.5 + p * 2.2
export const crossZ = 3.6
export const depotZ = 5.65
export const benchX = (p: number) => p % 2 === 0 ? 22.25 : 29.75
export const benchZ = (p: number) => -5.3 - Math.floor(p / 2) * 4.35
export const doorX = (d: number) => (d < 3 ? -33.2 : 18.5) + (d % 3) * 7.2
export const doorName = (d: number) => (d < 3 ? 'N' : 'X') + pad(d % 3 + 1)
export const slotName = (a: number, b: number) => 'A' + pad(a + 1) + '-' + pad(b + 1)
export const pickerName = (p: number) => 'NV-' + pad(p + 1)
export const tableName = (p: number) => 'DG-' + pad(p + 1)
export const distance = (p: number, a: number, b: number) =>
  Math.abs(aisleX(a) - depotX(p)) + depotZ - bayZ(b)
export const travelTime = (p: number, a: number, b: number) => Math.ceil(distance(p, a, b) / 1.2)

export type Demand = {
  id: string; at: number; service: Service; qty: number; aisle: number; bay: number; due: number; wave: string
}
export type Order = Demand & {
  picker: number; table: number; truck: string
  start: number; scan: number; picked: number; induct: number
  packing: number; packed: number; ready: number; shipped: number
}
export type Truck = {
  id: string; door: number; gate: number; dock: number; receipt: number; leave: number; pallets: number
}
export const MILESTONES = ['at','start','scan','picked','induct','packing','packed','ready','shipped'] as const
export type Step = typeof MILESTONES[number]
export const EVENTS = {
  at: 'Phát hành đơn', start: 'Nhận việc lấy hàng', scan: 'Quét tại kệ', picked: 'Hoàn tất lấy hàng',
  induct: 'Đến khu đóng gói', packing: 'Bắt đầu đóng gói', packed: 'Đóng gói xong', ready: 'Sẵn sàng xuất',
  shipped: 'Xuất kho', gate: 'Xe vào bãi', dock: 'Xe vào cửa', receipt: 'Nhận pallet', leave: 'Xe rời kho',
}
export type EventKind = keyof typeof EVENTS
export const SOURCES = ['OMS', 'WMS', 'YMS', 'TMS'] as const
export type Source = typeof SOURCES[number]
export const SOURCE: Record<EventKind, Source> = {
  at: 'OMS', start: 'WMS', scan: 'WMS', picked: 'WMS', induct: 'WMS', packing: 'WMS', packed: 'WMS',
  ready: 'WMS', shipped: 'TMS', gate: 'YMS', dock: 'YMS', receipt: 'WMS', leave: 'YMS',
}
export type Event = {
  id: string; time: number; kind: EventKind; ref: string; resource: string; location: string; units: number
}
// In a mid-shift trial, config is the requested target, not the crew at every instant.
export type Transition = {time:number; handover:number|null; available:number; deskFrom:number}
export type Shift = {
  orders: Order[]; trucks: Truck[]; config: Config; events: Event[]
  transition?: Transition; logged?:boolean
  tasks: Order[][]; batches: Order[][]
  orderById: Map<string, Order>; truckById: Map<string, Truck>
}
export function staffing(shift:Shift,t:number) {
  const m=shift.transition
  if (!m || m.handover===null) return {pickers:shift.tasks.length,tables:shift.batches.length}
  return {pickers:t<m.available ? BASE.pickers : BASE.pickers-1,tables:t<m.deskFrom ? BASE.tables : BASE.tables+1}
}
export type Selection = { kind:'zone'; id:Zone } | { kind:'picker'; id:number } | { kind:'table'; id:number } |
  { kind:'aisle'; id:number } | { kind:'truck'; id:string } | { kind:'order'; id:string }
export const emptyOrder = (d: Demand): Order => ({
  ...d, picker: -1, table: -1, truck: '',
  start: Infinity, scan: Infinity, picked: Infinity, induct: Infinity,
  packing: Infinity, packed: Infinity, ready: Infinity, shipped: Infinity,
})
export function asDemand(o: Demand): Demand {
  const { id, at, service, qty, aisle, bay, due, wave } = o
  return {id, at, service, qty, aisle, bay, due, wave}
}

export function zoneOf(o: Order, t: number): Zone {
  if (t < o.picked) return 'storage'
  if (t < o.packed) return 'pack'
  return t < o.shipped ? 'shipping' : 'yard'
}
export function statusOf(o: Order, t: number) {
  if (t < o.at) return 'Chưa phát hành'
  if (t < o.start) return 'Chờ lấy hàng'
  if (t < o.picked) return 'Đang lấy hàng'
  if (t < o.induct) return 'Trên băng chuyền'
  if (t < o.packing) return 'Chờ đóng gói'
  if (t < o.packed) return 'Đang đóng gói'
  if (t < o.ready) return 'Đang phân loại'
  return t < o.shipped ? 'Chờ xuất' : 'Đã xuất'
}
export function inService(tasks: Order[], t: number, from: 'start' | 'packing', end: 'picked' | 'packed') {
  let lo = 0, hi = tasks.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (tasks[mid][from] <= t) lo = mid + 1
    else hi = mid
  }
  return lo > 0 && tasks[lo-1][end] > t ? tasks[lo-1] : undefined
}
