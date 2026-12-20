import test from 'node:test'
import assert from 'node:assert/strict'
import { BASE, END, MILESTONES, SERVICES, asDemand, inService, type Demand, type Shift } from '../src/core/model'
import { generate, simulate } from '../src/core/simulate'
import { heat, histogram, laneIds, metrics, quantile, queueProfile, sla, snapshot, waiting } from '../src/core/metrics'
import { exportDemand, exportLog, importDemand, importLog } from '../src/core/csv'

const input = generate()
const shift = simulate(input)
const order: Demand = {id:'A',at:0,due:3600,qty:1,service:'Express',wave:'W-01',aisle:0,bay:0}
const tiny = {pickers:1,tables:1,policy:'fifo',capacity:1} as const

test('Manual case: 24.55 m per leg, 21 s walk, 38 s service and 8 s drop',()=>{
  const s = simulate([order],tiny)
  const o = s.orders[0]
  assert.deepEqual(MILESTONES.map(k=>o[k]),[0,0,59,88,153,153,199,239,1200])
  assert.equal(snapshot(s,0).activePick,1)
  assert.equal(snapshot(s,59).moving,21)
  assert.equal(snapshot(s,88).moving,42)
  assert.equal(snapshot(s,88).handling,46)
  assert.equal(snapshot(s,198).units,0)
  assert.equal(snapshot(s,199).units,1)
  assert.equal(snapshot(s,1199).shipped,0)
  assert.equal(snapshot(s,1200).shipped,1)
  assert.equal(sla(s.orders,3599).rate,null)
  assert.equal(sla(s.orders,3600).rate,100)
})
test('The same seed gives an identical trace, a different seed changes demand',()=>{
  assert.deepEqual(generate(),input)
  assert.notDeepEqual(generate(91),input)
  assert.equal(exportLog(simulate(input)),exportLog(shift))
})
test('Prefix queries are reproducible in either direction and contain no future counts',()=>{
  const times = [0,60,3600,5900,14327,18846,28746,42530,END]
  const early = times.map(t=>snapshot(shift,t))
  assert.deepEqual(times.slice().reverse().map(t=>snapshot(shift,t)).reverse(),early)
  times.forEach((t,i)=>{
    const records = shift.events.filter(e=>e.time<=t)
    const m = early[i]
    for (const k of ['at','picked','packed','shipped'] as const) {
      assert.equal(records.filter(e=>e.kind===k).length,m[k])
    }
    assert.equal(records.length,m.events)
    assert.ok(m.at>=m.picked && m.picked>=m.packed && m.packed>=m.shipped)
    assert.equal(m.units,records.filter(e=>e.kind==='packed').reduce((a,b)=>a+b.units,0))
    assert.equal(m.at,m.pick+m.activePick+m.picked)
    assert.equal(m.packed,m.staging+m.ship+m.shipped)
    assert.equal(m.activePick,shift.tasks.filter(j=>inService(j,t,'start','picked')).length)
    assert.equal(m.activePack,shift.batches.filter(j=>inService(j,t,'packing','packed')).length)
  })
})
function invariants(s: Shift) {
  assert.equal(new Set(s.events.map(e=>e.id)).size,s.events.length)
  assert.ok(s.events.every((e,i,a)=>e.time<=END && e.time>=0 && (!i || a[i-1].time<=e.time)))
  for (const o of s.orders) {
    for (let j=1; j<MILESTONES.length; j++) assert.ok(o[MILESTONES[j-1]] <= o[MILESTONES[j]])
    if (o.shipped<=END) {
      const tr = s.truckById.get(o.truck)!
      assert.equal(o.shipped,tr.leave)
      assert.ok(o.ready<=tr.leave-120 && tr.door>=3)
    }
  }
  s.tasks.forEach(list=>list.forEach((o,i)=>{if (i) assert.ok(list[i-1].picked<=o.start)}))
  s.batches.forEach(list=>list.forEach((o,i)=>{if (i) assert.ok(list[i-1].packed<=o.packing)}))
  for (const v of s.trucks) {
    assert.ok(v.gate<=v.dock && v.dock<v.leave)
    assert.ok(s.orders.filter(o=>o.truck===v.id).length<=s.config.capacity)
  }
}
test('Server exclusion, causal ordering, capacity and cut-off hold for constrained and abundant resources',()=>{
  for (const policy of ['fifo','edd'] as const) {
    for (const cap of [tiny,BASE,{pickers:14,tables:8,capacity:200}]) invariants(simulate(input,{...cap,policy}))
  }
})
test('Identical arrivals when servers have been idle cannot start earlier than release',()=>{
  const s = simulate(Array.from({length:24},(_,i)=>({...order,at:2800,id:'A'+i})))
  assert.equal(s.orders.filter(o=>o.start===2800).length,9)
  assert.ok(s.orders.every(o=>o.start>=o.at))
})
test('Non-preemptive EDD never chooses a future order',()=>{
  const d = [{...order,due:3400},{...order,at:1,due:3000,id:'B'},{...order,at:3,due:1200,id:'C'}]
  const fifo = simulate(d,tiny), edd = simulate(d,{...tiny,policy:'edd'})
  assert.deepEqual(fifo.tasks[0].map(o=>o.id),['A','B','C'])
  assert.deepEqual(edd.tasks[0].map(o=>o.id),['A','C','B'])
  assert.equal(edd.orders[2].shipped,1200)
  assert.equal(sla(edd.orders,1200).met,1)
})
test('Exact queue peaks and wait integrals match independent state projections',()=>{
  for (const id of laneIds) {
    const q = queueProfile(shift.orders,id)
    assert.equal(q.peak,shift.orders.filter(o=>waiting(o,q.time,id)).length)
    assert.equal(q.peak,snapshot(shift,q.time)[id])
    const integral = q.changes.reduce((sum,r,i,a)=>sum+r.n*((a[i+1]?.t??END)-r.t),0)
    assert.equal(integral,q.total)
  }
})
test('Unfinished work at shift close is censored and due but unshipped orders are late',()=>{
  const s = simulate([{...order,at:END-30,due:END},{...order,id:'B',at:END-20,due:END+300}],tiny)
  const m=metrics(s)
  assert.deepEqual(m.s.sla,{due:1,met:0,late:1,openLate:1,rate:0})
  assert.equal(m.s.pick,1)
  assert.equal(m.queues.pick.total,20)
  assert.equal(m.queues.pick.pending,1)
  assert.equal(m.lead95,null)
  assert.equal(m.queues.pack.p95,null)
  assert.equal(quantile([],0.95),null)
  assert.equal(quantile(Array.from({length:20},(_,i)=>i+1),.95),19)
})
test('Heat and chart totals reconcile to scans, waits and unit totals',()=>{
  const m = metrics(shift)
  assert.equal(heat(shift,0,'pick').max,0)
  assert.equal(heat(shift,END,'pick').cells.reduce((s,c)=>s+c.value,0),m.s.picked)
  const w = heat(shift,END,'wait')
  assert.ok(Math.abs(w.pack*60 - m.queues.pack.total)<1e-5)
  assert.ok(Math.abs(w.ship*60 - m.queues.ship.total)<1e-5)
  assert.equal(histogram(shift.orders,'packed',300,true).reduce((s,x)=>s+x,0),m.s.units)
})
test('All scenarios preserve quantities, deadlines and demand IDs',()=>{
  const newShift = simulate(input,{pickers:8,tables:5,policy:'edd',capacity:68})
  assert.deepEqual(shift.orders.map(asDemand),newShift.orders.map(asDemand))
  assert.equal(metrics(shift).services.length,SERVICES.length)
  assert.throws(()=>simulate(input,{...BASE,tables:0}))
})
test('Normalized log replays independently of file ordering; identical duplicates are idempotent',()=>{
  const text = exportLog(shift)
  const [head,...rows] = text.split('\r\n')
  const {shift:again,repeats} = importLog([head,rows[0],...rows.reverse()].join('\r\n'))
  assert.equal(repeats,1)
  assert.equal(exportLog(again),text)
  assert.deepEqual(metrics(shift),metrics(again))
  assert.deepEqual(importDemand(exportDemand(input)),input)
})
test('Conflicts, out-of-range slots, missing predecessors and shared-resource collisions are rejected',()=>{
  const csv = exportDemand([order])
  assert.throws(()=>importDemand(csv.replace('A01-01','A12-01')))
  assert.throws(()=>importDemand(csv.replace(',1,',',-1,')))
  assert.throws(()=>importDemand(csv.replace('06:00','18:01')))
  assert.throws(()=>importDemand(exportDemand([order,order])))
  const trace = exportLog(simulate([order],tiny))
  const rows = trace.split('\r\n')
  const scan = rows.find(s=>s.startsWith('A.scan,'))!
  assert.throws(()=>importLog([...rows,scan.replace('06:00:59','06:00:58')].join('\r\n')),/event_id/)
  assert.throws(()=>importLog(rows.filter(s=>s!==scan).join('\r\n')),/Thiếu/)
  assert.throws(()=>importLog(trace.replace('A.at,06:00:00,OMS','A.at,06:00:00,WMS')))
  const more = rows.filter(r=>r.startsWith('A.')).map(r=>r.replace(/^A\./,'B.').replace(',A,',',B,'))
  assert.throws(()=>importLog([...rows,...more].join('\r\n')),/trùng giờ/)
})
