import { BASE, POLICIES, type Config, type Demand } from './model'
import { simulate } from './simulate'
import { metrics } from './metrics'
import { columns, resultRow } from './experiments'
import { csv } from './csv'

// Fixed baseline headcount and vehicle capacity. All staffing combinations allowed by this layout.
export function allocations() {
  const list:Config[]=[]
  const total=BASE.pickers+BASE.tables
  for(let tables=1;tables<=8;tables++)for(const policy of POLICIES){
    const pickers=total-tables
    list.push({pickers,tables,policy,capacity:BASE.capacity})
  }
  return list
}
export type Goal = 'deadline'|'cycle'
export function score(demand:Demand[],cfg:Config){
  const m=metrics(simulate(demand,cfg))
  return {cfg,late:m.s.sla.late,open:m.s.at-m.s.shipped,p95:m.lead95,details:resultRow(cfg,m)}
}
export type Candidate=ReturnType<typeof score>
export function rank(candidates:Candidate[],goal:Goal) {
  const cycle=(x:Candidate)=>x.p95??Number.POSITIVE_INFINITY
  return candidates.slice().sort((a,b)=>{
    // Null P95 means nothing shipped. Penalize open work before using the completed-order percentile.
    const late=a.late-b.late,open=a.open-b.open,lead=cycle(a)===cycle(b)?0:cycle(a)-cycle(b)
    const priority=goal==='deadline'?(late||open||lead):(open||lead||late)
    return priority || Math.abs(a.cfg.tables-BASE.tables)-Math.abs(b.cfg.tables-BASE.tables)
      || POLICIES.indexOf(a.cfg.policy)-POLICIES.indexOf(b.cfg.policy)
      || a.cfg.tables-b.cfg.tables
  })
}
export function frontier(items:Candidate[]) {
  const cycle=(x:Candidate)=>x.p95??Number.POSITIVE_INFINITY
  return items.filter(x=>!items.some(y=>
    (y.late<=x.late && y.open<=x.open && cycle(y)<=cycle(x))
    && (y.late<x.late || y.open<x.open || cycle(y)<cycle(x))))
}
export function gridCsv(items:Candidate[]) {
  const efficient=frontier(items)
  const a=rank(items,'deadline'),b=rank(items,'cycle')
  return csv(['deadline_rank','cycle_rank','pareto',...columns],
    a.map((x,i)=>[i+1,b.indexOf(x)+1,efficient.includes(x)?1:0,...x.details]))
}
