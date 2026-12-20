import {
  END, SERVICES, bayZ, clamp, distance, travelTime, type Demand, type Layer, type Order, type Service, type Shift, type Step, type Zone
} from './model'

export type Lane = 'pick' | 'pack' | 'ship'
export const LANES: Record<Lane, {from: Step; to: Step; label: string; zone: Zone}> = {
  pick: {from:'at', to:'start', label:'Chờ lấy hàng', zone:'storage'},
  pack: {from:'induct', to:'packing', label:'Chờ đóng gói', zone:'pack'},
  ship: {from:'ready', to:'shipped', label:'Chờ xuất', zone:'shipping'},
}
export const laneIds = Object.keys(LANES) as Lane[]
export const waitTime = (o: Order, t: number, lane: Lane) => {
  const {from,to} = LANES[lane]
  return Math.max(0,Math.min(o[to],t) - o[from])
}
export const waiting = (o: Order, t: number, lane: Lane) => {
  const {from,to} = LANES[lane]
  return o[from] <= t && t < o[to]
}
export function quantile(data: number[], p: number) {
  if (!data.length) return null
  const idx = Math.max(0, Math.ceil(p * data.length) - 1)
  return data.slice().sort((a,b) => a-b)[idx]
}
export const rate = (a: number, b: number) => b ? 100 * a/b : null
export function sla(orders: Order[], t = END) {
  let due = 0, met = 0, openLate = 0
  for (const o of orders) if (o.due <= t) {
    due++
    if (o.shipped <= o.due) met++
    if (o.shipped > t) openLate++
  }
  return {due,met,late:due-met,openLate,rate:rate(met,due)}
}
export function byGrade(orders: Order[], service: Service) {return orders.filter(o => o.service === service)}

// The timeline always shows observations up to the requested time. Work in progress is clipped at t.
export function snapshot(shift: Shift, t: number) {
  const s = {at:0, picked:0, packed:0, shipped:0, units:0, shippedUnits:0, pickedUnits:0,
    pick:0, pack:0, ship:0, moving:0, handling:0, activePick:0, activePack:0, staging:0,
    onSite:0, receipts:0, hourUnits:0, previousHour:0, wave:'', events:0}
  for (const o of shift.orders) {
    if (o.at > t) break
    s.at++
    s.wave = o.wave
    if (o.start > t) s.pick++
    else {
      if (o.picked > t) s.activePick++
      const busy = Math.min(o.picked,t) - o.start
      const walk = travelTime(o.picker, o.aisle, o.bay)
      const out = Math.min(walk, o.scan-o.start, busy)
      const back = clamp(Math.min(t,o.picked) - o.scan, 0, walk)
      s.moving += out + back
      s.handling += busy - out - back
    }
    if (o.picked <= t) {s.picked++; s.pickedUnits += o.qty}
    if (o.induct <= t && o.packing > t) s.pack++
    if (o.packing <= t && o.packed > t) s.activePack++
    if (o.packed <= t) {
      s.packed++
      s.units += o.qty
      if (o.packed > t-3600) s.hourUnits += o.qty
      else if (o.packed > t-7200) s.previousHour += o.qty
    }
    if (o.ready <= t && o.shipped > t) s.ship++
    if (o.packed <= t && o.ready > t) s.staging++
    if (o.shipped <= t) {s.shipped++; s.shippedUnits += o.qty}
  }
  for (const v of shift.trucks) {
    if (v.gate <= t && v.leave > t) s.onSite++
    if (v.receipt <= t) s.receipts += v.pallets
  }
  let lo = 0, hi = shift.events.length
  while (lo < hi) {
    const mid = (lo+hi) >>> 1
    if (shift.events[mid].time <= t) lo = mid + 1
    else hi = mid
  }
  s.events = lo
  const uph = t ? Math.round(s.hourUnits * 3600 / Math.min(3600,t)) : 0
  const variation = t >= 7200 && s.previousHour ? 100*(s.hourUnits-s.previousHour)/s.previousHour : null
  return { ...s, uph, variation, sla:sla(shift.orders,t), travel:rate(s.moving,s.moving+s.handling) }
}
export type Snapshot = ReturnType<typeof snapshot>

export function queueProfile(orders: Order[], lane: Lane, until = END) {
  const {from, to} = LANES[lane]
  const deltas = new Map<number,number>(), waits: number[] = []
  let total = 0, pending = 0
  for (const o of orders) {
    if (o[from] > until) continue
    const w = waitTime(o,until,lane)
    total += w
    waits.push(w)
    if (o[to] > until) pending++
    if (o[from] === o[to]) continue
    deltas.set(o[from],(deltas.get(o[from]) ?? 0)+1)
    if (o[to] <= until) deltas.set(o[to],(deltas.get(o[to]) ?? 0)-1)
  }
  let peak = 0, time = 0, n = 0
  const changes = [...deltas].sort(([a],[b]) => a-b).map(([t,d])=>{
    n += d
    if (n > peak) {peak = n; time = t}
    return {t,n}
  })
  return {lane, peak, time, total, pending, changes, arrivals:waits.length,
    p95:quantile(waits,0.95), avg:waits.length ? total / waits.length : null}
}
export function metrics(shift: Shift) {
  const orders = shift.orders
  const queues = {pick:queueProfile(orders,'pick'), pack:queueProfile(orders,'pack'), ship:queueProfile(orders,'ship')}
  const services = SERVICES.map(service => {
    const group = byGrade(orders, service)
    return {service,count:group.length, ...sla(group)}
  })
  const s = snapshot(shift,END)
  const hours = 12*(shift.config.pickers + shift.config.tables)
  const packBusy = orders.reduce((sum,o)=>sum+Math.max(0, Math.min(END,o.packed)-o.packing),0)
  // The person remains on payroll while changing roles but serves neither queue.
  const change=shift.transition
  const moved=change && change.handover!==null
  const packSeconds=END*shift.config.tables-(moved?Math.min(END,change.deskFrom):0)
  const pickSeconds=END*shift.config.pickers+(moved?Math.min(END,change.available):0)
  const packingUsage = rate(packBusy, packSeconds)
  const pickUsage = rate(s.moving+s.handling, pickSeconds)
  const lead = orders.filter(o => o.shipped <= END).map(o => o.shipped - o.at)
  return {s, queues, services, hours, packingUsage, pickUsage, lead95:quantile(lead,.95)}
}
export type Metrics = ReturnType<typeof metrics>
export function waveNames(demand: Demand[]) {return [...new Set(demand.map(o=>o.wave))]}

// "Orders packed" histogram uses left-closed, right-open bins. 18:00 is in the last bin.
export function histogram(orders: Order[], step: Step, width = 300, units = false, until = END) {
  const bins = Array(Math.ceil(END/width)).fill(0) as number[]
  for (const o of orders) {
    if (o[step] > until) continue
    bins[Math.min(bins.length-1,Math.floor(o[step]/width))] += units ? o.qty : 1
  }
  return bins
}
export function spark(orders: Order[], t: number, hours: boolean) {
  const values = Array.from({length:25},()=>0)
  for (const o of orders) {
    if (o.packed > t) continue
    for (let i = 0; i < values.length; i++) {
      const time = Math.max(0,t-7200+i*300)
      if (o.packed <= time && (!hours || o.packed > time-3600)) values[i] += o.qty
    }
  }
  if (hours) return values.map((v,i)=> v * 3600 / clamp(t-7200+i*300,1,3600))
  return values
}

// Positions between barcode milestones are estimates. Count one entry per traversed bay and leg.
export function heat(shift: Shift, t: number, layer: Layer) {
  const cells = Array.from({length:64},(_,i)=>({aisle:Math.floor(i/8), bay:i%8, value:0, arrivals:0}))
  let pack = 0, ship = 0, packedIn=0, readyIn=0
  if (layer !== 'none') for (const o of shift.orders) {
    if (o.at > t) break
    const cell = cells[8*o.aisle+o.bay]
    if (layer === 'pick' && o.scan <= t) cell.value++
    if (layer === 'wait') {
      cell.arrivals++
      if (o.induct<=t) packedIn++
      if (o.ready<=t) readyIn++
      cell.value += waitTime(o,t,'pick')/60
      pack += waitTime(o,t,'pack')/60
      ship += waitTime(o,t,'ship')/60
    }
    if (layer === 'traffic' && o.start <= t) {
      const leg = travelTime(o.picker,o.aisle,o.bay)
      const total = distance(o.picker,o.aisle,o.bay)
      const outward = Math.min(leg,o.scan-o.start)
      const back = Math.min(leg,o.picked-o.scan)
      for (let b = o.bay; b < 8; b++) {
        const fraction = (bayZ(b)-bayZ(o.bay))/total
        if (o.start + outward*(1-fraction) <= t) cells[o.aisle*8+b].value++
        if (o.scan <= t && o.scan + back*fraction <= t) cells[o.aisle*8+b].value++
      }
    }
  }
  if (layer==='wait') for(const c of cells)c.value/=Math.max(1,c.arrivals)
  const packAvg=pack/Math.max(1,packedIn),shipAvg=ship/Math.max(1,readyIn)
  const max = Math.max(...cells.map(c=>c.value),packAvg,shipAvg)
  const hot = cells.reduce((a,b) => a.value>=b.value ? a : b)
  return {cells, max, hot, pack, ship, packAvg,shipAvg}
}
