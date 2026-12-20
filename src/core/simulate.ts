import { BASE, DEFAULT_SEED, END, LOAD_CUTOFF, POLICIES, SERVICES, depotX, emptyOrder, pad, travelTime,
  type Config, type Demand, type Order, type Policy, type Truck } from './model'
import { indexShift } from './events'
import { random } from './random'

// Eighteen release waves, two periods of higher demand. Synthetic, not a site forecast.
const VOLUME = [64, 74, 79, 82, 94, 146, 172, 143, 92, 60, 62, 75, 94, 128, 126, 94, 79, 67]
export function generate(seed = DEFAULT_SEED): Demand[] {
  const draw = random(seed)
  const demand: Demand[] = []
  for (let i = 0; i < VOLUME.length; i++) {
    const n = Math.round(VOLUME[i] * (0.89 + 0.22 * draw()))
    const start = 60 + i * 36 * 60
    for (let j = 0; j < n; j++) {
      const at = start + Math.floor(1020 * draw())
      const r = draw()
      const grade = r < (i === 6 ? 0.42 : 0.22) ? 0 : r < 0.77 ? 1 : 2
      const hot = draw() < 0.32
      demand.push({
        id:'DH-' + pad(demand.length + 1,5), at, service:SERVICES[grade],
        qty:1 + Math.floor(draw() * 9),
        aisle: hot ? 2 + Math.floor(draw()*2) : Math.floor(draw()*8),
        bay: Math.floor(draw()*8), due:at + [60,115,165][grade] * 60, wave:'W-' + pad(i+1),
      })
    }
  }
  return demand.sort((a,b) => a.at - b.at || compareId(a, b))
}

function compareId(a: Demand, b: Demand) { return a.id < b.id ? -1 : a.id === b.id ? 0 : 1 }

// A scheduling key only. The contractual due time never changes. The 80-minute cap
// represents the reference express allowance plus one 20-minute departure cycle.
export function priority(o: Demand, policy: Policy) {
  if(policy==='fifo') return 0
  return policy==='cap80' ? Math.min(o.due,o.at+80*60) : o.due
}

// Min-heap over waiting jobs. An idle resource can only choose among jobs that have arrived.
class Queue {
  items: Order[] = []
  before: (a: Order, b: Order) => number
  constructor(by: 'at' | 'induct' | 'ready', policy: Policy) {
    this.before = (a,b) => priority(a,policy) - priority(b,policy) || a[by] - b[by] || compareId(a,b)
  }
  add(job: Order) {
    let i = this.items.length
    while (i > 0) {
      const p = (i-1) >> 1
      if (this.before(job, this.items[p]) >= 0) break
      this.items[i] = this.items[p]
      i = p
    }
    this.items[i] = job
  }
  take() {
    const first = this.items[0], last = this.items.pop()!
    if (this.items.length) {
      let i = 0
      while (i * 2 + 1 < this.items.length) {
        let j = i * 2 + 1
        if (j + 1 < this.items.length && this.before(this.items[j + 1],this.items[j]) < 0) j++
        if (this.before(last, this.items[j]) <= 0) break
        this.items[i] = this.items[j]
        i = j
      }
      this.items[i] = last
    }
    return first
  }
}

// The system is feed-forward with unbounded intermediate buffers and no blocking back-pressure.
// Each stage can therefore be scheduled in its own chronological event sweep.
function dispatch(orders: Order[], by: 'at' | 'induct', free: number[], earliest: number, policy: Policy,
  process: (o: Order, server: number, now: number) => number) {
  const start = by === 'at' ? 'start' : 'packing'
  const arrivals = orders.filter(o => o[start] > END && o[by] <= END).sort((a,b) => a[by] - b[by] || compareId(a,b))
  const queue = new Queue(by,policy)
  let i = 0, now = earliest
  while (i < arrivals.length || queue.items.length) {
    const resource = free.indexOf(Math.min(...free))
    now = Math.max(now, free[resource])
    if (!queue.items.length) now = Math.max(now, arrivals[i][by])
    if (now > END) return
    while (i < arrivals.length && arrivals[i][by] <= now) queue.add(arrivals[i++])
    free[resource] = process(queue.take(), resource, now)
  }
}

function fleet() {
  const trucks: Truck[] = []
  // Outbound trucks are assigned in rotation, with a two-minute loading cut-off.
  for (let i = 0; i < 36; i++) {
    const leave = (i+1) * 1200
    const dock = Math.max(60 + i*90, leave - 2580)
    trucks.push({id:'XK-' + pad(i+1), door:3 + i%3, gate:Math.max(0,dock-60),
      dock, leave, receipt:Infinity, pallets:0})
  }
  for (let i = 0; i < 36; i++) {
    const gate = 130 + i * 1130
    trucks.push({id:'NK-' + pad(i+1), door:i%3, gate, dock:gate+70,
      receipt:gate+1270, leave:gate+2390, pallets:12 + i*7%13})
  }
  return trucks
}
type Rules = Pick<Config,'capacity' | 'policy'>
function ship(orders: Order[], trucks: Truck[], cfg: Rules, earliest:number) {
  const arrivals = orders.filter(o => o.shipped > END && o.ready <= END).sort((a,b) => a.ready-b.ready || compareId(a,b))
  const queue = new Queue('ready', cfg.policy)
  let i = 0
  for (const truck of trucks) {
    if (truck.door < 3 || truck.leave - LOAD_CUTOFF < earliest) continue
    while (i < arrivals.length && arrivals[i].ready <= truck.leave - LOAD_CUTOFF) queue.add(arrivals[i++])
    for (let j = 0; j < cfg.capacity && queue.items.length; j++) {
      const o = queue.take()
      o.shipped = truck.leave
      o.truck = truck.id
    }
  }
}

// Fill only unassigned steps. Callers own the working orders and resource calendars.
// Preserve the last real release of every resource so that idle ties replay exactly.
export function completeSchedule(orders: Order[], trucks: Truck[], cfg: Rules,
  calendar: {earliest:number; pickers:number[]; tables:number[]}) {
  const limit = (x: number) => x <= END ? x : Infinity
  dispatch(orders,'at',calendar.pickers,calendar.earliest,cfg.policy,(o,p,t) => {
    o.picker = p
    o.start = t
    const travel = travelTime(p,o.aisle,o.bay)
    const operation = 32 + 6 * o.qty + (o.bay * 11 + o.aisle * 3) % 19
    o.scan = limit(t + travel + operation)
    o.picked = limit(o.scan + travel + 8)
    o.induct = limit(o.picked + Math.ceil((26 - depotX(p) + 10) / 0.85))
    return o.picked
  })
  dispatch(orders,'induct',calendar.tables,calendar.earliest,cfg.policy,(o,p,t) => {
    o.table = p
    o.packing = t
    o.packed = limit(t + 38 + 8 * o.qty + (o.bay * 3 + o.aisle) % 17)
    o.ready = limit(o.packed + 40 + Math.floor(p / 2)*7)
    return o.packed
  })
  ship(orders,trucks,cfg,calendar.earliest)
}

export function simulate(demand: Demand[], cfg: Config = BASE) {
  if (!Number.isInteger(cfg.pickers) || cfg.pickers < 1 || cfg.pickers > 14 ||
      !Number.isInteger(cfg.tables) || cfg.tables < 1 || cfg.tables > 8 ||
      !Number.isInteger(cfg.capacity) || cfg.capacity < 1 || cfg.capacity > 200 ||
      !POLICIES.includes(cfg.policy)) throw Error('Cấu hình nguồn lực không hợp lệ.')
  const orders = demand.map(emptyOrder).sort((a,b) => a.at - b.at || compareId(a,b))
  const trucks = fleet()
  completeSchedule(orders,trucks,cfg,{
    earliest:0, pickers:Array<number>(cfg.pickers).fill(0), tables:Array<number>(cfg.tables).fill(0),
  })
  return indexShift(orders,trucks,{...cfg})
}
