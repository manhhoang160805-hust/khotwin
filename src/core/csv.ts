import Papa from 'papaparse'
import { END, MILESTONES, SERVICES, SOURCE, START_HOUR, asDemand, clock, emptyOrder,
  type Config, type Demand, type EventKind, type Order, type Shift, type Truck } from './model'
import { indexShift } from './events'

export const MAX_ORDERS = 5000
const DEMAND_FIELDS = ['order_id','release','service','qty','slot','due','wave']
const LOG_FIELDS = ['event_id','time','source','event','ref','resource','location','units','service','due']
export const CSV_LIMIT = 8 * 1024 * 1024
type Row = Record<string,string>

export function csv(fields: string[], rows: (number|string)[][]) {
  return '\ufeff' + Papa.unparse({fields, data:rows}, {newline:'\r\n',escapeFormulae:true})
}
export function readCsvRows(text: string, fields: string[], limit: number) {
  if (text.length > CSV_LIMIT) throw Error('Tệp vượt 8 MB.')
  const result = Papa.parse<Row>(text.replace(/^\ufeff/,''),{
    header:true, delimiter:',', skipEmptyLines:'greedy', preview:limit+1,
    transformHeader:h=>h.trim(), transform:v=>v.trim(),
  })
  if (result.errors.length) throw Error('CSV không hợp lệ. Kiểm tra dấu phẩy, dấu ngoặc kép và số cột.')
  const headers = result.meta.fields ?? []
  if (headers.length !== fields.length || !fields.every(f=>headers.includes(f))) {
    throw Error('Cần đúng các cột ' + fields.join(', ') + '. Hãy tải mẫu CSV.')
  }
  if (!result.data.length || result.data.length > limit) throw Error('Cần từ 1 đến ' + limit + ' dòng dữ liệu.')
  return result.data
}
function parseTime(s: string, due = false) {
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s)) throw Error('Giờ phải theo HH:mm hoặc HH:mm:ss.')
  const [h,m,secs=0] = s.split(':').map(Number)
  const t = (h-START_HOUR)*3600 + m*60 + secs
  if (t < 0 || (!due && t > END)) throw Error('Giờ sự kiện phải trong ca 06:00–18:00.')
  return t
}
function identifier(s: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(s)) throw Error('Mã chỉ gồm chữ Latin, số, gạch ngang hoặc gạch dưới, tối đa 32 ký tự.')
  return s
}
function number(s: string, low = 1, high = 99) {
  if (!/^\d+$/.test(s) || +s < low || +s > high) throw Error('Số lượng phải là số nguyên từ ' + low + ' đến ' + high + '.')
  return +s
}
function parseDemand(r: Row): Demand {
  const at = parseTime(r.release), due = parseTime(r.due,true)
  if (due <= at) throw Error('Hạn xuất phải sau lúc phát hành trong cùng ngày.')
  const service = SERVICES.find(s=>s === r.service)
  if (!service) throw Error('Dịch vụ phải là Express, Standard hoặc Economy.')
  const m = /^A0([1-8])-0([1-8])$/.exec(r.slot)
  if (!m) throw Error('Vị trí ngoài mặt bằng A01-01 đến A08-08.')
  return {id:identifier(r.order_id), at, due, wave:identifier(r.wave), service, qty:number(r.qty),
    aisle:+m[1]-1, bay:+m[2]-1}
}
function rowError(index: number, err: unknown): never {
  throw Error('Dòng ' + (index+2) + ' · ' + (err instanceof Error ? err.message : String(err)))
}
export function importDemand(text: string) {
  const ids = new Set<string>()
  return readCsvRows(text,DEMAND_FIELDS,MAX_ORDERS).map((r,i)=>{
    try {
      const d = parseDemand(r)
      if (ids.has(d.id)) throw Error('Trùng mã đơn ' + d.id + '.')
      ids.add(d.id)
      return d
    } catch (e) {return rowError(i,e)}
  }).sort((a,b)=>a.at-b.at)
}
export function exportDemand(demand: Demand[]) {
  return csv(DEMAND_FIELDS,demand.map(o=>[o.id,clock(o.at,true),o.service,o.qty,
    'A0'+(o.aisle+1)+'-0'+(o.bay+1),clock(o.due,true),o.wave]))
}
export function exportLog(shift: Shift) {
  return csv(LOG_FIELDS,shift.events.map(e=>{
    const o = e.kind === 'at' ? shift.orderById.get(e.ref) : undefined
    return [e.id,clock(e.time,true),SOURCE[e.kind],e.kind,e.ref,e.resource,e.location,e.units,
      o?.service ?? '', o ? clock(o.due,true) : '']
  }))
}
const TRUCK_STEPS = ['gate','dock','receipt','leave'] as const
function checkSequence(ref: string, times: number[]) {
  for (let i=1; i<times.length; i++) if (times[i]<times[i-1]) {
    throw Error(ref+' · Thiếu mốc trước hoặc thứ tự thời gian không hợp lệ.')
  }
}
function checkOverlap(blocks: [number, number][], name: string) {
  blocks.sort((a,b)=>a[0]-b[0])
  for (let i=1; i<blocks.length; i++) {
    if (blocks[i][0]<blocks[i-1][1]) throw Error('Tài nguyên '+name+' bị xếp trùng giờ.')
  }
}
// Read a normalized, single-shift trace. The replay path never reschedules logged jobs.
export function importLog(text: string) {
  const rows = readCsvRows(text, LOG_FIELDS, 50000)
  const unique = new Map<string, Row>()
  const orders = new Map<string, Order>(), trucks = new Map<string, Truck>()
  let repeats = 0
  rows.forEach((r,i)=>{
    try {
      const kind = r.event as EventKind
      if (!Object.hasOwn(SOURCE,kind) || r.source !== SOURCE[kind]) throw Error('Loại sự kiện và nguồn không khớp.')
      const id = identifier(r.ref)
      if (r.event_id !== id+'.'+kind) throw Error('event_id phải bằng ref.event.')
      const existing = unique.get(r.event_id)
      if (existing) {
        if (!LOG_FIELDS.every(k=>existing[k]===r[k])) throw Error('Cùng event_id nhưng nội dung khác.')
        repeats++
        return
      }
      unique.set(r.event_id,r)
      parseTime(r.time)
      if (kind === 'at') {
        const d = parseDemand({order_id:id,release:r.time,service:r.service,qty:r.units,
          slot:r.location,due:r.due,wave:r.resource})
        orders.set(id,emptyOrder(d))
      } else {
        if (r.service || r.due) throw Error('Chỉ điền service và due ở sự kiện at.')
        if (kind === 'gate') {
          if (!/^[NX]0[1-3]$/.test(r.resource)) throw Error('Cửa xe phải là N01–N03 hoặc X01–X03.')
          const door = +r.resource[2]-1+(r.resource[0]==='X'?3:0)
          trucks.set(id,{id,door,gate:parseTime(r.time),dock:Infinity,receipt:Infinity,leave:Infinity,pallets:0})
        }
      }
    } catch (e) {rowError(i,e)}
  })
  if (!orders.size || orders.size > MAX_ORDERS) throw Error('Nhật ký cần 1–5.000 đơn phát hành.')
  const config: Config = {pickers:1,tables:1,capacity:1,policy:'fifo'}
  for (const o of orders.values()) {
    if (trucks.has(o.id)) throw Error('Trùng mã xe và đơn '+o.id+'.')
    for (const k of MILESTONES) {
      const r = unique.get(o.id+'.'+k)
      if (!r) continue
      o[k] = parseTime(r.time)
      if (k === 'start') {
        if (!/^NV-\d{2}$/.test(r.resource)) throw Error(o.id+' · Cần mã NV-01 đến NV-14.')
        o.picker = number(r.resource.slice(3),1,14)-1
        config.pickers = Math.max(config.pickers,o.picker+1)
      }
      if (k === 'packing') {
        if (!/^DG-\d{2}$/.test(r.resource)) throw Error(o.id+' · Cần mã DG-01 đến DG-08.')
        o.table = number(r.resource.slice(3),1,8)-1
        config.tables = Math.max(config.tables,o.table+1)
      }
      if (k === 'shipped') o.truck = r.resource
    }
    checkSequence(o.id,MILESTONES.map(k=>o[k]))
  }
  for (const v of trucks.values()) {
    for (const k of TRUCK_STEPS) {
      const r = unique.get(v.id+'.'+k)
      if (!r) continue
      v[k] = parseTime(r.time)
      if (k==='receipt') {
        if (v.door>=3) throw Error('Xe xuất không có mốc nhận pallet.')
        v.pallets = number(r.units,1,999)
      }
    }
    checkSequence(v.id,v.door<3 ? [v.gate,v.dock,v.receipt,v.leave] : [v.gate,v.dock,v.leave])
  }
  const loads = new Map<string,number>()
  for (const o of orders.values()) if (o.shipped<=END) {
    const truck = trucks.get(o.truck)
    if (!truck || truck.door<3 || truck.leave !== o.shipped) throw Error(o.id+' · Cần xe xuất rời kho đúng giờ giao.')
    const load = 1+(loads.get(truck.id) ?? 0)
    config.capacity = Math.max(config.capacity, load)
    loads.set(truck.id,load)
  }
  const shift = indexShift([...orders.values()].sort((a,b)=>a.at-b.at || (a.id<b.id?-1:1)),
    [...trucks.values()].sort((a,b)=>a.gate-b.gate || (a.id<b.id?-1:1)),config)
  shift.logged=true
  for (const event of shift.events) {
    const r = unique.get(event.id)
    if (!r || r.resource !== event.resource || r.location !== event.location || r.units !== String(event.units)) {
      throw Error(event.id+' · Tài nguyên, vị trí hoặc số lượng không khớp.')
    }
  }
  if (unique.size !== shift.events.length) throw Error('Có sự kiện không gắn được với đơn hoặc xe. Kiểm tra at và gate.')
  shift.tasks.forEach((tasks,i)=>checkOverlap(tasks.map(o=>[o.start,o.picked]),'NV-'+(i+1)))
  shift.batches.forEach((tasks,i)=>checkOverlap(tasks.map(o=>[o.packing,o.packed]),'DG-'+(i+1)))
  for (let door=0; door<6; door++) checkOverlap(shift.trucks.filter(v=>v.door===door && v.dock<=END)
    .map(v=>[v.dock,v.leave]),'cửa '+(door+1))
  return {shift,demand:shift.orders.map(asDemand),repeats}
}
