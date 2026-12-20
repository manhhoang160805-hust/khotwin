import { BASE, END, LOAD_CUTOFF, POLICIES, asDemand, clock, emptyOrder, statusOf,
  type Order, type Policy, type Shift } from './model'
import { completeSchedule } from './simulate'
import { indexShift } from './events'
import { sameConfig } from './experiments'
import { quantile, sla, waitTime } from './metrics'
import { csv, exportLog } from './csv'

export type Decision = {time:number; policy:Policy; handover:number|null}
export type Trial = ReturnType<typeof resume>
const stamp = (t:number)=>t<=END ? clock(t,true) : ''
const late=(o:Order)=>o.due<=END && o.shipped>o.due

// An outbound manifest is immutable from its cut-off, even while the truck is on site.
// This lower bound uses only issued orders, closed manifests and the departure calendar.
export function lockedLate(base:Shift,time:number) {
  let next=Infinity
  for(const v of base.trucks) if(v.door>=3 && v.leave-LOAD_CUTOFF>time) next=Math.min(next,v.leave)
  return base.orders.filter(o=>o.at<=time && o.due<=END &&
    (o.shipped-LOAD_CUTOFF<=time ? o.shipped>o.due : next>o.due))
}

// Resume a simulation of A immediately AFTER the selected second. This is not a
// reconstruction from a real trace. In-flight jobs keep the service times of A.
// The returning picker is NV-09. A non-null handover creates a fifth workstation.
export function resume(base:Shift,decision:Decision) {
  const {time,policy,handover}=decision
  if (base.logged || base.transition || !sameConfig(base.config,BASE) || !Number.isInteger(time) || time<0 || time>END ||
      !POLICIES.includes(policy) || (handover!==null && (!Number.isInteger(handover) || handover<0 || handover>END))) {
    throw Error('Cần dùng ca A, thời điểm trong ca và thời gian bàn giao hợp lệ.')
  }
  const earliest=time+1
  const pickers=Array<number>(BASE.pickers).fill(0), tables=Array<number>(BASE.tables).fill(0)
  const orders=base.orders.map(old=>{
    const o=emptyOrder(asDemand(old))
    if(old.start<=time) {
      o.picker=old.picker
      o.start=old.start
      o.scan=old.scan
      o.picked=old.picked
      o.induct=old.induct
      pickers[o.picker]=Math.max(pickers[o.picker],o.picked)
    }
    if(old.packing<=time) {
      o.table=old.table
      o.packing=old.packing
      o.packed=old.packed
      o.ready=old.ready
      tables[o.table]=Math.max(tables[o.table],o.packed)
    }
    if(old.shipped-LOAD_CUTOFF<=time) {
      o.truck=old.truck
      o.shipped=old.shipped
    }
    return o
  })
  const available=Math.max(earliest,pickers[BASE.pickers-1])
  const deskFrom=handover===null ? Infinity : available+handover
  if (handover!==null) {
    pickers[BASE.pickers-1]=Infinity
    tables.push(deskFrom)
  }
  completeSchedule(orders,base.trucks,{capacity:BASE.capacity,policy},{earliest,pickers,tables})
  const shipped=orders.filter(o=>o.shipped<=END)
  const rescued:Order[]=[], newLate:Order[]=[]
  for (const o of orders) {
    const before=base.orderById.get(o.id)!
    if(late(before)&&!late(o)) rescued.push(o)
    if(!late(before)&&late(o)) newLate.push(o)
  }
  const p95=(lane:'pick'|'pack')=>quantile(orders.filter(o=>(lane==='pick'?o.at:o.induct)<=END)
    .map(o=>waitTime(o,END,lane)),.95)
  return {orders,decision:{...decision},available,deskFrom,rescued,newLate,
    ...sla(orders),open:orders.length-shipped.length,
    lead95:quantile(shipped.map(o=>o.shipped-o.at),.95),pick95:p95('pick'),pack95:p95('pack')}
}

// IDs span nine pickers and five desks, with one worker covering both NV-09 and
// DG-05 in disjoint intervals. Preserve that calendar for 3D replay and KPI denominators.
export function trialShift(base:Shift,result:Trial):Shift {
  const {time,policy,handover}=result.decision
  const moves=Number(handover!==null)
  return indexShift(result.orders,base.trucks,{...BASE,policy,
    pickers:BASE.pickers-moves,tables:BASE.tables+moves},
    {time,handover,available:result.available,deskFrom:result.deskFrom})
}
export function trialLog(base:Shift,result:Trial) {
  return exportLog(trialShift(base,result))
}
export function trialCsv(base:Shift,result:Trial) {
  const {time,policy,handover}=result.decision
  return csv(['decision','policy','handover_s','desk_05_from','order_id','service','release','due','state_at_decision',
    'shipped_a','shipped_trial','delta_s','due_in_shift','late_a','late_trial','rescued','new_late'],
    result.orders.map(o=>{
      const prev=base.orderById.get(o.id)!
      return [stamp(time),policy,handover??'',stamp(result.deskFrom),o.id,o.service,stamp(o.at),clock(o.due,true),
        statusOf(prev,time),stamp(prev.shipped),stamp(o.shipped),
        Math.max(prev.shipped,o.shipped)<=END?o.shipped-prev.shipped:'',
        Number(o.due<=END),Number(late(prev)),Number(late(o)),Number(late(prev)&&!late(o)),Number(!late(prev)&&late(o))]
    }))
}
export const decisionFields=['decision','policy','handover_s','desk_05_from','locked_late','due','late','rescued','new_late',
  'sla_pct','open','p95_pick_s','p95_pack_s','p95_lead_shipped_s']
export function decisionValues(r:Trial,locked:number) {
  return [stamp(r.decision.time),r.decision.policy,r.decision.handover??'',stamp(r.deskFrom),
    locked,r.due,r.late,r.rescued.length,r.newLate.length,r.rate==null?'':Number(r.rate.toFixed(5)),
    r.open,r.pick95??'',r.pack95??'',r.lead95??'']
}
export function decisionsCsv(rows:{trial:Trial;locked:number}[]) {
  return csv(decisionFields,rows.map(({trial,locked})=>decisionValues(trial,locked)))
}
