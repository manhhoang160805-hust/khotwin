import { BASE, type Config, type Shift } from './model'
import { csv } from './csv'
import { metrics, type Metrics } from './metrics'

export const PLANS = {
  base: { label:'Ca gốc', cfg:BASE },
  picker: { label:'Thêm 1 người lấy', cfg:{...BASE,pickers:10} },
  table: { label:'Thêm 1 bàn', cfg:{...BASE,tables:5} },
  transfer: { label:'Chuyển 1 người sang đóng gói', cfg:{...BASE,pickers:8,tables:5} },
  capacity: { label:'Tăng tải xe', cfg:{...BASE,capacity:88} },
  edd: { label:'Ưu tiên hạn xuất', cfg:{...BASE,policy:'edd'} },
  flexible: { label:'Chuyển người + ưu tiên hạn', cfg:{...BASE,pickers:8,tables:5,policy:'edd'} },
  both: { label:'Thêm 1 bàn + ưu tiên hạn', cfg:{...BASE,tables:5,policy:'edd'} },
  capped: { label:'Hạn ưu tiên 80 phút', cfg:{...BASE,policy:'cap80'} },
  balanced: { label:'Chuyển người + hạn 80 phút', cfg:{...BASE,pickers:8,tables:5,policy:'cap80'} },
} satisfies Record<string,{label:string;cfg:Config}>
export type Plan = keyof typeof PLANS
export const planIds = Object.keys(PLANS) as Plan[]
export const sameConfig = (a: Config,b: Config) => a.pickers === b.pickers && a.tables === b.tables &&
  a.capacity === b.capacity && a.policy === b.policy
export function planLabel(c: Config) {
  const id = planIds.find(p=>sameConfig(PLANS[p].cfg,c))
  return id ? PLANS[id].label : 'Kịch bản tùy chỉnh'
}
export const columns = ['pickers','tables','capacity','policy','orders','units_packed','shipped','due','late',
  'sla_pct','express_late','standard_late','economy_late','peak_pick','peak_pack','peak_ship',
  'p95_pick_s','p95_pack_s','p95_ship_s','p95_lead_shipped_s','labor_h','pick_usage_pct','pack_usage_pct','open_late']
export function resultRow(c:Config, m:Metrics) {
  const {s,queues:q} = m
  const pct = (n:number|null)=>n==null ? '' : Number(n.toFixed(5))
  return [c.pickers,c.tables,c.capacity,c.policy,s.at,s.units,s.shipped,s.sla.due,s.sla.late,pct(s.sla.rate),
    ...m.services.map(g=>g.late),q.pick.peak,q.pack.peak,q.ship.peak,q.pick.p95??'',q.pack.p95??'',q.ship.p95??'',
    m.lead95??'',m.hours,pct(m.pickUsage),pct(m.packingUsage),s.sla.openLate]
}
export function comparisonCsv(shifts: Shift[]) {
  return csv(['case',...columns],shifts.map((s,i)=>[i ? 'B':'A',...resultRow(s.config,metrics(s))]))
}
