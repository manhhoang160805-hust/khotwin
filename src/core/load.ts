import { asDemand, type Demand } from './model'
export const LOADS = [100,120,150] as const
export type Load = typeof LOADS[number]

// Keep the same release times, service, deadline, quantities and slots.
// Add one extra order for every fifth (or second) release, starting with index 0.
export function stress(demand:Demand[],load:Load):Demand[] {
  if(load===100) return demand
  const ids=new Set(demand.map(o=>o.id))
  let n=0
  const extra=demand.filter((_,k)=>k%(load===120?5:2)===0).map(o=>{
    let id='S-'+o.id
    if(id.length>32||ids.has(id)) do {id='PLUS-'+(++n)} while(ids.has(id))
    ids.add(id)
    return {...asDemand(o),id}
  })
  return [...demand,...extra]
}
