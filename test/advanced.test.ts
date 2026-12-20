import test from 'node:test'
import assert from 'node:assert/strict'
import { BASE, END, MILESTONES, POLICIES, aisleX, asDemand, bayZ, crossZ, depotX, depotZ,
  distance, emptyOrder, travelTime, type Demand, type Config, type Order, type Policy } from '../src/core/model'
import { priority, generate, simulate } from '../src/core/simulate'
import { exportDemand, importDemand, exportLog, importLog } from '../src/core/csv'
import { heat, metrics, queueProfile, snapshot } from '../src/core/metrics'
import { pickerPath, pickerPose } from '../src/core/motion'
import { allocations, frontier, rank, score } from '../src/core/search'
import { stress } from '../src/core/load'
import { missedDepartures, findingsCsv } from '../src/core/cutoffs'
import { residualCsv, validateTrace } from '../src/core/validation'
import { PLANS } from '../src/core/experiments'
import { random } from '../src/core/random'
import { resume, type Decision } from '../src/core/decision'

const full=generate()
const sample=full.slice(0,48)
const unit:Demand={id:'D',wave:'W1',service:'Express',at:0,qty:1,aisle:0,bay:0,due:3600}

// A deliberately slow reference scheduler. No heap, no event sweeps. Scan all open
// jobs and check every available resource once a second, including dispatch cutoffs.
function reference(demand:Demand[],cfg:Config,plan?:Decision) {
  const jobs=demand.map(emptyOrder)
  function choose(arrival:'at'|'induct'|'ready',done:'start'|'packing'|'shipped',now:number) {
    const rule=plan&&now>plan.time?plan.policy:cfg.policy
    const key=(o:Order)=>rule==='fifo'?o[arrival]:
      rule==='cap80'?Math.min(o.due,o.at+4800):o.due
    return jobs.filter(o=>o[arrival]<=now && o[done]===Infinity)
      .sort((a,b)=>key(a)-key(b)||a[arrival]-b[arrival]||(a.id<b.id?-1:1))[0]
  }
  const pick=Array<number>(cfg.pickers).fill(0)
  const pack=Array<number>(cfg.tables).fill(0)
  const limit=(x:number)=>x>43200?Infinity:x
  for(let t=0;t<=43200;t++){
    if(plan && t===plan.time+1 && plan.handover!==null) {
      pack.push(Math.max(t,pick.pop()!)+plan.handover)
    }
    while(Math.min(...pick)<=t) {
      const task=choose('at','start',t)
      if(!task)break
      const i=pick.indexOf(Math.min(...pick)),a=task.aisle,b=task.bay
      const dz=5.65-(-18.9+2.38*b+(b>3?2.4:0)),dx=Math.abs((-18.5+4.25*a)-(-18.5+2.2*i))
      const walk=Math.ceil((dx+dz)/1.2)
      task.picker=i
      task.start=t
      task.scan=limit(t+walk+32+task.qty*6+(11*b+3*a)%19)
      task.picked=pick[i]=limit(task.scan+walk+8)
      task.induct=limit(task.picked+Math.ceil((36-(-18.5+2.2*i))/.85))
    }
    while(Math.min(...pack)<=t){
      const task=choose('induct','packing',t)
      if(!task)break
      const i=pack.indexOf(Math.min(...pack))
      task.table=i
      task.packing=t
      task.packed=pack[i]=limit(t+38+8*task.qty+(3*task.bay+task.aisle)%17)
      task.ready=limit(task.packed+40+7*Math.floor(i/2))
    }
    if(t>0&&t%1200===0) for(let i=0;i<cfg.capacity;i++){
      const task=choose('ready','shipped',t-120)
      if(!task)break
      task.shipped=t
      task.truck='XK-'+String(t/1200).padStart(2,'0')
    }
    if(jobs.every(o=>o.shipped<Infinity))break
  }
  return jobs
}

for(const policy of POLICIES) test('Independent per-second scheduler matches all events for '+policy,()=>{
  for(let seed=1;seed<=3;seed++) {
    const rng=random(seed)
    const demand=generate(seed).slice(0,36).map((o,i)=>({...o,at:6*Math.floor(rng()*30),
      due:i%5===0?3600:6000+Math.floor(rng()*7000)}))
    const cfg:Config={pickers:seed+1,tables:seed,capacity:8,policy}
    const expected=reference(demand,cfg),actual=simulate(demand.slice().reverse(),cfg)
    for(const o of expected) assert.deepEqual(actual.orderById.get(o.id),o)
  }
})
test('One-second scheduler independently reproduces partial-day reallocations and truck cutoffs',()=>{
  const burst=generate(38).slice(0,160).map((o,i)=>({...o,at:i%43*4,due:i%5===0?1200:4900+i*21,qty:i%3+1}))
  const a=simulate(burst)
  for(const time of [0,329,1080,1412])for(const policy of ['cap80','edd'] as const) {
    const plan={time,policy,handover:time===329?null:95}
    const results=new Map(resume(a,plan).orders.map(o=>[o.id,o]))
    for(const o of reference(burst,BASE,plan))assert.deepEqual(results.get(o.id),o)
  }
})
test('The CAP80 priority key cannot change the recorded due time or grant an actual deadline',()=>{
  assert.equal(priority(unit,'cap80'),3600)
  const later={...unit,at:200,due:8200}
  assert.equal(priority(later,'cap80'),5000)
  assert.equal(priority(later,'edd'),8200)
  assert.equal(priority(later,'fifo'),0)
  const m=simulate(full,PLANS.balanced.cfg)
  assert.deepEqual(m.orders.map(asDemand),full)
  assert.equal(metrics(m).s.sla.due,1644)
})
test('An order ready at the exact two-minute cutoff boards; one second later misses the truck',()=>{
  const d=(offset:number)=>simulate([{...unit,at:1200-120-239+offset}]).orders[0]
  assert.equal(d(0).ready,1080)
  assert.equal(d(0).shipped,1200)
  assert.equal(d(1).shipped,2400)
})
test('Floor geometry, distance and interpolation agree for every worker and slot',()=>{
  const near=(a:number,b:number)=>Math.abs(a-b)<1e-7
  for(let p=0;p<14;p++)for(let a=0;a<8;a++)for(let b=0;b<8;b++) {
    const o=emptyOrder({...unit,aisle:a,bay:b})
    const path=pickerPath(p,o)
    const total=path.slice(1).reduce((sum,[x,z],i)=>sum+Math.hypot(path[i][0]-x,path[i][1]-z),0)
    assert(near(total,distance(p,a,b)))
    const leg=travelTime(p,a,b)
    o.start=0;o.scan=leg+38;o.picked=o.scan+leg+8
    const slot=pickerPose(p,o,leg)
    assert(near(slot.x,aisleX(a))&&near(slot.z,bayZ(b))&&!slot.walking)
    for(let t=0;t<leg;t++){
      const out=pickerPose(p,o,t),back=pickerPose(p,o,o.scan+leg-t)
      assert(near(out.x,back.x)&&near(out.z,back.z))
      assert(near(out.x,depotX(p))||near(out.x,aisleX(a))||near(out.z,crossZ))
    }
    assert.equal(pickerPose(p,o,o.picked).z,depotZ)
  }
})
test('Every heatmap crossing follows the actual rack geometry in both directions',()=>{
  const shift=simulate([unit]),o=shift.orders[0]
  for(let t=0;t<=o.picked;t++) {
    const data=heat(shift,t,'traffic'),z=pickerPose(0,o,t).z
    for(const c of data.cells) {
      const count=t<o.scan?Number(z<=bayZ(c.bay)+1e-8):1+Number(z>=bayZ(c.bay)-1e-8)
      assert.equal(c.value,c.aisle?0:count)
    }
  }
})
test('Wait heat recovers queue integrals, including censored entries, not-yet-released and zero waits',()=>{
  const main=simulate(full)
  for(const t of [0,580,10800,16740,18846,END]){
    const data=heat(main,t,'wait')
    assert.equal(data.cells.reduce((sum,c)=>sum+c.arrivals,0),snapshot(main,t).at)
    const close=(x:number,y:number)=>assert(Math.abs(x-y)<1e-5)
    close(data.cells.reduce((sum,c)=>sum+c.value*c.arrivals,0)*60,queueProfile(main.orders,'pick',t).total)
    for(const lane of ['pack','ship'] as const){
      const measured=queueProfile(main.orders,lane,t)
      close((lane==='pack'?data.packAvg:data.shipAvg)*measured.arrivals*60,measured.total)
    }
  }
})
test('Staff search is exhaustive within the 13-worker, 68-order dispatch constraint',()=>{
  const grid=allocations()
  assert.equal(grid.length,24)
  assert.equal(new Set(grid.map(c=>JSON.stringify(c))).size,24)
  assert(grid.every(c=>c.tables+c.pickers===13&&c.capacity===68))
  const cases=grid.map(c=>score(full,c))
  const deadline=rank(cases,'deadline')[0],speed=rank(cases,'cycle')[0]
  assert.deepEqual(deadline.cfg,PLANS.balanced.cfg)
  assert.deepEqual([deadline.late,deadline.open,deadline.p95],[0,0,3524])
  assert.deepEqual(speed.cfg,PLANS.transfer.cfg)
  assert.deepEqual([speed.late,speed.open,speed.p95],[9,0,3361])
  assert.deepEqual(new Set(frontier(cases)),new Set([speed,deadline]))
  assert.equal(rank(cases.slice().reverse(),'deadline')[0],deadline)
  assert.equal(rank(cases.slice().reverse(),'cycle')[0],speed)
})
test('When nothing has shipped, minimum open work and ties do not treat missing P95 as good',()=>{
  const grid=allocations().map(c=>score([{...unit,at:END-1,due:END}],c))
  assert(grid.every(r=>r.p95===null&&r.late===1&&r.open===1))
  assert.deepEqual(rank(grid,'deadline')[0].cfg,BASE)
  assert.deepEqual(rank(grid,'cycle')[0].cfg,BASE)
  assert.equal(frontier(grid).length,24)
})
test('Synthetic loads are reproducible, preserve original rows and avoid imported ID collisions',()=>{
  const list=['X'.repeat(32),'PLUS-1','A','S-A','S-S-A'].map(id=>({...unit,id}))
  const input=structuredClone(list)
  assert.equal(stress(list,120).length,6)
  const extra=stress(list,150)
  assert.equal(extra.length,8)
  assert.deepEqual(extra,stress(list,150))
  assert.equal(importDemand(exportDemand(extra)).length,8)
  assert.deepEqual(list,input)
  assert.equal(stress(full,120).length,2068)
  assert.equal(stress(full,150).length,2585)
})
test('Independent replay comparison distinguishes agreement, residuals and missing data',()=>{
  const exact=validateTrace(importLog(exportLog(simulate(sample))).shift)
  assert(exact.steps.every(s=>s.n===48&&s.mae===0&&s.bias===0&&s.p95===0))
  const text=exportLog(simulate([unit]))
  const changed=text.replace('D.scan,06:00:59','D.scan,06:01:09')
  const result=validateTrace(importLog(changed).shift)
  const scan=result.steps.find(s=>s.step==='scan')!
  assert.deepEqual([scan.mae,scan.bias,scan.p95,scan.worst],[10,-10,10,'D'])
  assert(residualCsv(result).includes('D,scan,06:01:09,06:00:59,-10'))
  const partial=text.split('\r\n').filter(x=>!x.startsWith('D.')||x.startsWith('D.at,')).join('\r\n')
  const missing=validateTrace(importLog(partial).shift)
  assert(missing.steps.every(s=>s.n===0&&s.simulatedOnly===1&&s.mae===null))
  const tmp=simulate([{...unit,at:END-3,due:END}])
  assert(validateTrace(tmp).steps.at(-1)?.neither===1)
})
test('A reconstruction with alternative resources cannot change the original event log',()=>{
  const data=simulate(sample,{pickers:7,tables:3,capacity:20,policy:'edd'})
  const before=exportLog(data),r=validateTrace(data)
  assert(r.steps.some(s=>s.mae!==null&&s.mae>0))
  assert.equal(exportLog(data),before)
  assert.deepEqual(r.pairs.map(p=>p.observed.id),sample.map(o=>o.id))
  assert.equal(r.steps.length,MILESTONES.length-1)
})
test('Duplicate and malformed events do not silently change an observed job',()=>{
  const s=exportLog(simulate([unit]))
  for(const row of [s.replace('D.scan,06:00:59','D.scan,05:59:59'),s.replace('D.scan,','bad.scan,'),
    s.replace('D,NV-01,A01-01','D,NV-17,A01-01'),
    s.replace('D,XK-01,SHIP','D,XK-02,SHIP')])assert.throws(()=>importLog(row))
  assert.throws(()=>simulate([unit],{...BASE,policy:'invalid' as Policy}))
})

test('Cutoff analysis reconciles to every due and late order, even if no feasible trip exists',()=>{
  const facts=missedDepartures(simulate(full))
  assert.equal(facts.length,121)
  assert.equal(facts.filter(r=>r.phase==='Chờ đóng gói').length,109)
  assert.equal(facts.filter(r=>r.phase==='Đang đóng gói').length,8)
  assert.equal(facts.filter(r=>r.phase==='Đang phân loại').length,4)
  assert.deepEqual([facts[0].order.id,facts[0].cutoff,facts[0].departure,facts[0].lateSeconds],
    ['DH-00865',21480,21600,2210])
  assert(facts.every(r=>r.order.at<=r.cutoff&&r.departure<=r.order.due&&r.order.due<r.departure+1200))
  assert.equal(findingsCsv(facts).split('\r\n').length,122)
  assert.equal(missedDepartures(simulate(full,PLANS.balanced.cfg)).length,0)
  const none=missedDepartures(simulate([{...unit,at:END-70,due:END-10}]))
  assert.equal(none.length,1)
  assert.equal(none[0].cutoff,Infinity)
  assert.equal(none[0].lateSeconds,10)
})
