import test from 'node:test'
import assert from 'node:assert/strict'
import { BASE, END, LOAD_CUTOFF, MILESTONES, POLICIES, asDemand, clock, parseShiftClock, staffing, type Policy } from '../src/core/model'
import { exportLog, importLog } from '../src/core/csv'
import { generate, simulate } from '../src/core/simulate'
import { stress } from '../src/core/load'
import { decisionsCsv, lockedLate, resume, trialCsv, trialLog, trialShift, type Decision } from '../src/core/decision'
import { metrics, sla } from '../src/core/metrics'
import { PLANS } from '../src/core/experiments'

const base=simulate(generate()), t=16680
const change:Decision={time:t,policy:'cap80',handover:600}

test('A no-op branch exactly replays A, even between idle bursts, near cutoffs, or at day end',()=>{
  const before=exportLog(base)
  for(const time of [0,31,521,1079,1080,1081,3203,9467,t,18846,21480,39000,43199,END]) {
    const result=resume(base,{time,policy:'fifo',handover:null})
    assert.deepEqual(result.orders,base.orders)
  }
  for(const policy of POLICIES) assert.deepEqual(resume(base,{...change,policy,time:END}).orders,base.orders)
  assert.equal(exportLog(base),before)
})

test('Starting before the first release with no transition reproduces a full-day 8+5 trial',()=>{
  const actual=resume(base,{time:0,policy:'cap80',handover:0})
  assert.deepEqual(actual.orders,simulate(generate(),PLANS.balanced.cfg).orders)
  assert.deepEqual(actual.orders.map(asDemand),base.orders.map(asDemand))
  assert.deepEqual([actual.late,actual.rescued.length,actual.newLate.length],[0,121,0])
})

test('Immutable committed steps, in-flight jobs, manifests and 13-person staffing survive every rule',()=>{
  const prior=exportLog(base)
  for(const policy of POLICIES) {
    const r=resume(base,{...change,policy})
    assert.equal(r.available,t+38)
    assert.equal(r.deskFrom,t+638)
    for(const o of r.orders) {
      const a=base.orderById.get(o.id)!
      for(const s of MILESTONES)if(Math.min(o[s],a[s])<=t)assert.equal(o[s],a[s])
      if(a.start<=t) assert.deepEqual([o.picker,o.scan,o.picked,o.induct],[a.picker,a.scan,a.picked,a.induct])
      if(a.packing<=t) assert.deepEqual([o.table,o.packed,o.ready],[a.table,a.packed,a.ready])
      if(Math.min(a.shipped,o.shipped)<=t+LOAD_CUTOFF)assert.deepEqual([o.shipped,o.truck],[a.shipped,a.truck])
      if(o.picker===8)assert(o.start<=t && o.picked+600<=r.deskFrom)
      if(o.table===4)assert(o.packing>=r.deskFrom)
    }
    assert(r.orders.some(o=>o.table===4&&o.packing===r.deskFrom))
    assert.equal(r.late,121-r.rescued.length+r.newLate.length)
  }
  assert.equal(prior,exportLog(base))
})

test('The locked lower bound respects the exact cutoff and never uses unreleased orders',()=>{
  const tracked='DH-00865'
  assert(!lockedLate(base,21479).some(o=>o.id===tracked))
  assert(lockedLate(base,21480).some(o=>o.id===tracked))
  for(const [time,n] of [[0,0],[t,35],[18846,52],[21480,87],[END,121]]) {
    const locked=lockedLate(base,time)
    assert.equal(locked.length,n)
    const partial=simulate(generate().filter(o=>o.at<=time))
    assert.deepEqual(lockedLate(partial,time).map(o=>o.id),locked.map(o=>o.id))
    for(const policy of POLICIES) {
      const r=resume(base,{...change,time,policy})
      const byId=new Map(r.orders.map(o=>[o.id,o]))
      assert(locked.every(o=>o.at<=time && byId.get(o.id)!.shipped>o.due))
    }
  }
  assert.equal(resume(base,{...change,policy:'edd'}).late,35)
})

test('Both rescued and newly late orders are counted, including open work in overload',()=>{
  const loaded=simulate(stress(generate(),150))
  const r=resume(loaded,change)
  assert.deepEqual([r.rescued.length,r.newLate.length,r.late,r.open],[138,17,1498,329])
  assert.equal(r.late,sla(loaded.orders).late-r.rescued.length+r.newLate.length)
  assert(r.openLate>0)
})

test('The exported trial is replayable and exposes both the decision and changes per order',()=>{
  const r=resume(base,change)
  const text=trialLog(base,r)
  assert.deepEqual(importLog(text).shift.orders,r.orders)
  const lines=trialCsv(base,r).split('\r\n')
  assert.equal(lines.length,r.orders.length+1)
  assert.equal(lines.filter(l=>l.endsWith(',1,0')).length,58)
  assert(lines.some(l=>l.includes('DH-00865')&&l.includes('12:40:00,12:00:00,-2400')))
  const stats=decisionsCsv([{trial:r,locked:lockedLate(base,t).length}])
  assert(stats.includes('10:38:00,cap80,600,10:48:38,35,1644,63,58,0'))
})

test('No future desk is available when closing and incompatible plans cannot branch',()=>{
  const short=simulate(generate().slice(0,9).map((o,i)=>({...o,at:END-35,due:END+i+10})))
  const r=resume(short,{time:END-20,policy:'edd',handover:0})
  assert.equal(r.deskFrom,Infinity)
  assert.equal(r.lead95,null)
  assert.equal(r.rate,null)
  assert(!r.orders.some(o=>o.table===4))
  for(const bad of [{time:END+1},{time:-1},{handover:-1},{handover:NaN},{policy:'invalid' as Policy}]) {
    assert.throws(()=>resume(base,{...change,...bad}))
  }
  assert.throws(()=>resume(simulate(generate().slice(0,30),{...BASE,tables:3}),change))
})

test('Replay changes staffing only after the in-flight pick and the handover, with no double counting',()=>{
  const r=resume(base,change), shift=trialShift(base,r), m=metrics(shift)
  assert.deepEqual(staffing(shift,r.available-1),{pickers:9,tables:4})
  assert.deepEqual(staffing(shift,r.available),{pickers:8,tables:4})
  assert.deepEqual(staffing(shift,r.deskFrom-1),{pickers:8,tables:4})
  assert.deepEqual(staffing(shift,r.deskFrom),{pickers:8,tables:5})
  assert.deepEqual(shift.events.filter(e=>e.time<=t),base.events.filter(e=>e.time<=t))
  assert.equal(m.hours,156)
  const effective={p:0,b:0}
  for(let i=0;i<END;i++) {
    const crew=staffing(shift,i)
    effective.p+=crew.pickers
    effective.b+=crew.tables
    assert(crew.pickers+crew.tables<=13)
  }
  assert.equal(effective.p+effective.b,m.hours*3600-change.handover!)
  const service=(step:'start'|'packing',end:'picked'|'packed')=>shift.orders.reduce((total,o)=>
    total+Math.max(0,Math.min(o[end],END)-o[step]),0)
  assert.equal(m.pickUsage,100*service('start','picked')/effective.p)
  assert.equal(m.packingUsage,100*service('packing','packed')/effective.b)
  assert.deepEqual([m.queues.pick.p95,m.queues.pack.p95,m.lead95],[r.pick95,r.pack95,r.lead95])
  assert.throws(()=>resume(trialShift(base,resume(base,{time:t,policy:'fifo',handover:null})),change))
  assert.throws(()=>resume(importLog(exportLog(base)).shift,change))
})

test('Time controls round-trip all 43,201 seconds and reject impossible decisions',()=>{
  for(let i=0;i<=END;i++) assert.equal(parseShiftClock(clock(i,true)),i)
  assert.equal(parseShiftClock('10:38'),t)
  for(const bad of ['18:00:01','05:59:59','12:61','12:35:60','10:00:0','11.22','11:',''])assert.equal(parseShiftClock(bad),null)
})
