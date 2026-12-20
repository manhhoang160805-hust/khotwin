import {
  BASE, MILESTONES, doorName, pickerName, slotName, tableName, END, type Transition,
  type Step, type Config, type Event, type Shift, type Order, type Truck,
} from './model'

function orderPosition(o: Order, step: Step): [string, string] {
  switch (step) {
    case 'at': return [o.wave, slotName(o.aisle, o.bay)]
    case 'start':
    case 'scan': return [pickerName(o.picker), slotName(o.aisle, o.bay)]
    case 'picked': return [pickerName(o.picker), 'INFEED']
    case 'induct': return ['CV-01', 'PACK']
    case 'packing':
    case 'packed': return [tableName(o.table), 'PACK']
    case 'ready': return ['CV-02', 'SHIP']
    case 'shipped': return [o.truck, 'SHIP']
  }
}

// The event log and all indexes are projections of the same transitions.
// Never display a resource assignment before its start event.
export function indexShift(orders: Order[], trucks: Truck[], config: Config, transition?:Transition): Shift {
  const tasks: Order[][] = Array.from({length:transition?BASE.pickers:config.pickers}, () => [])
  const batches: Order[][] = Array.from({length:config.tables}, () => [])
  const events: Event[] = []
  const orderById = new Map<string, Order>()
  const truckById = new Map<string, Truck>()
  for (const o of orders) {
    orderById.set(o.id, o)
    if (o.picker >= 0) tasks[o.picker].push(o)
    if (o.table >= 0) batches[o.table].push(o)
    for (const kind of MILESTONES) {
      if (o[kind] > END) break
      const [resource, location] = orderPosition(o, kind)
      events.push({id:o.id + '.' + kind, ref:o.id, kind, time:o[kind], resource, location, units:o.qty})
    }
  }
  for (const list of tasks) list.sort((a,b) => a.start - b.start)
  for (const list of batches) list.sort((a,b) => a.packing - b.packing)
  for (const v of trucks) {
    truckById.set(v.id, v)
    for (const kind of ['gate','dock','receipt','leave'] as const) {
      if (v[kind] > END) continue
      events.push({id:v.id + '.' + kind, ref:v.id, kind, time:v[kind], resource:doorName(v.door),
        location:kind === 'gate' || kind === 'leave' ? 'YARD' : doorName(v.door),
        units:kind === 'receipt' ? v.pallets : 0})
    }
  }
  events.sort((a,b) => a.time - b.time || (a.id < b.id ? -1 : 1))
  return {orders, trucks, config, events, tasks, batches, orderById, truckById, transition}
}
