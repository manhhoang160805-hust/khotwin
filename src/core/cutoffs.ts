import { END, LOAD_CUTOFF, clock, statusOf, type Order, type Shift } from './model'
import { csv } from './csv'

export type Finding = {order:Order;departure:number;cutoff:number;phase:string;lateSeconds:number}

// Retrospective analysis only. A CSV trace need not include an actual service calendar or cutoff.
export function missedDepartures(shift:Shift):Finding[] {
  const departures=shift.trucks.filter(v=>v.door>=3&&v.leave<=END)
    .map(v=>v.leave).sort((a,b)=>b-a)
  return shift.orders.filter(o=>o.due<=END && o.shipped>o.due).map(order=>{
    const departure=departures.find(t=>t<=order.due&&t-LOAD_CUTOFF>=order.at)??Infinity
    const cutoff=departure-LOAD_CUTOFF
    const phase=Number.isFinite(cutoff)?statusOf(order,cutoff):'Không có chuyến kịp hạn'
    return {order,departure,cutoff,phase,lateSeconds:Math.min(END,order.shipped)-order.due}
  }).sort((a,b)=>b.lateSeconds-a.lateSeconds || a.order.due-b.order.due || (a.order.id<b.order.id?-1:1))
}
export function findingsCsv(list:Finding[]) {
  const stamp=(v:number)=>Number.isFinite(v)?clock(v,true):''
  return csv(['order_id','service','release','due','last_on_time_departure','cutoff','state_at_cutoff',
    'ready','shipped','observed_late_s','open_at_end'],list.map(({order:o,departure,cutoff,phase,lateSeconds})=>
    [o.id,o.service,stamp(o.at),stamp(o.due),stamp(departure),stamp(cutoff),phase,stamp(o.ready),stamp(o.shipped),
      lateSeconds,Number(o.shipped>END)]))
}
