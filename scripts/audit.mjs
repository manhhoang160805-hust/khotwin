// Independent reconciliation. Only published CSVs and the declared summary are read.
// This script deliberately does not import the simulator, projections or chart code.
import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import Papa from 'papaparse'

const root='output/experiments/'
const read=name=>readFileSync(root+name,'utf8')
const rows=name=>{
  const {data,errors}=Papa.parse(read(name+'.csv'),{header:true,skipEmptyLines:true})
  assert.equal(errors.length,0,'Malformed '+name)
  return data
}
const close=12*3600
function seconds(stamp) {
  const [h,m,s]=stamp.split(':').map(Number)
  return (h-6)*3600+m*60+s
}
const p95=values=>values.slice().sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1]
const mean=nums=>nums.reduce((x,y)=>x+y,0)/nums.length
const control=JSON.parse(read('ca-goc.json'))
const reference=control.metrics
const events=rows('nhat-ky-goc')
const inputs=rows('don-goc')
const ids=new Set(), byRef=new Map(), sources={}
const byResource=new Map()
let last=-1
for(const r of events) {
  assert(!ids.has(r.event_id))
  assert.equal(r.event_id,r.ref+'.'+r.event)
  ids.add(r.event_id)
  sources[r.source]=(sources[r.source]||0)+1
  const t=seconds(r.time)
  assert(t>=last && t>=0 && t<=close)
  last=t
  if(!byRef.has(r.ref)) byRef.set(r.ref,new Map())
  byRef.get(r.ref).set(r.event,{...r,t})
}
assert.equal(ids.size,reference.s.events)
function book(resource,start,stop) {
  assert(start<=stop)
  if(!byResource.has(resource)) byResource.set(resource,[])
  byResource.get(resource).push([start,stop])
}
const traces=[],vehicleLoads=new Map()
const required=['at','start','scan','picked','induct','packing','packed','ready','shipped']
const counts={orders:0,units:0,shipped:0,eligible:0,met:0,late:0,lateByClass:{},inboundPallets:0}
for(const d of inputs) {
  const entry=byRef.get(d.order_id)
  assert(entry,'Order missing from log '+d.order_id)
  const r=Object.fromEntries(entry)
  const timeline=required.map(k=>r[k]?.t??Infinity)
  assert(timeline.every((v,i)=>!i||timeline[i-1]<=v))
  assert.equal(r.at.time,d.release)
  assert.equal(r.at.service,d.service)
  assert.equal(r.at.due,d.due)
  assert.equal(r.at.location,d.slot)
  assert.equal(r.at.resource,d.wave)
  for(const event of entry.values()) assert.equal(event.units,d.qty)
  if(r.start) book(r.start.resource,r.start.t,r.picked?.t??close)
  if(r.packing) book(r.packing.resource,r.packing.t,r.packed?.t??close)
  counts.orders++
  if(r.packed) counts.units+=+r.packed.units
  if(r.shipped) {
    counts.shipped++
    const vehicle=r.shipped.resource, departure=byRef.get(vehicle)?.get('leave')
    assert(departure?.resource.startsWith('X'))
    assert.equal(departure.t,r.shipped.t)
    assert(r.ready.t<=departure.t-120)
    vehicleLoads.set(vehicle,(vehicleLoads.get(vehicle)??0)+1)
  }
  if(seconds(d.due)<=close) {
    counts.eligible++
    if(r.shipped && r.shipped.t<=seconds(d.due)) counts.met++
    else {
      counts.late++
      counts.lateByClass[d.service]=(counts.lateByClass[d.service]||0)+1
    }
  }
  traces.push(r)
}
for(const ref of byRef.values()) if(ref.has('dock')) {
  const v=ref.get('dock')
  book(v.resource,v.t,ref.get('leave').t)
  counts.inboundPallets+=Number(ref.get('receipt')?.units??0)
}
for(const [name,blocks] of byResource) {
  blocks.sort(([a],[b])=>a-b)
  for(let j=1;j<blocks.length;j++)assert(blocks[j][0]>=blocks[j-1][1],name+' overlap')
}
const maxVehicleLoad=Math.max(...vehicleLoads.values())
assert(maxVehicleLoad<=control.config.capacity)
assert.equal(counts.orders,reference.s.at)
assert.equal(counts.shipped,reference.s.shipped)
assert.equal(counts.units,reference.s.units)
assert.equal(counts.inboundPallets,reference.s.receipts)
for(const k of ['late','met','due']) assert.equal(k==='due'?counts.eligible:counts[k],reference.s.sla[k])
for(const g of reference.services) assert.equal(counts.lateByClass[g.service]??0,g.late)
const queueCheck={}
for(const [key,first,end] of [['pick','at','start'],['pack','induct','packing'],['ship','ready','shipped']]) {
  // A loop over every observed integer second in every wait, independent of the sweep algorithm.
  const samples=new Uint16Array(close+1)
  const durations=[]
  for(const r of traces) if(r[first]) {
    const a=r[first].t,b=r[end]?.t??close
    durations.push(b-a)
    for(let i=a;i<b;i++) samples[i]++
    if(!r[end]) samples[close]++
  }
  const peak=samples.reduce((a,b)=>Math.max(a,b),0)
  const facts={peak,time:samples.indexOf(peak),total:samples.subarray(0,close).reduce((x,y)=>x+y,0),p95:p95(durations)}
  for(const [k,v] of Object.entries(facts)) assert.equal(v,reference.queues[key][k],key+' '+k)
  queueCheck[key]=facts
}
const p95Lead=p95(traces.filter(r=>r.shipped).map(r=>r.shipped.t-r.at.t))
assert.equal(p95Lead,reference.lead95)
const byCutoff={},lateCases=rows('tre-han-goc')
assert.equal(lateCases.length,counts.late)
assert.equal(new Set(lateCases.map(x=>x.order_id)).size,counts.late)
for (const row of lateCases) {
  const r=Object.fromEntries(byRef.get(row.order_id)),due=seconds(r.at.due)
  assert(r.shipped.t>due && due<=close)
  const end=Math.floor(due/1200)*1200-120
  assert.equal(end,seconds(row.cutoff))
  assert.equal(r.shipped.t-due,+row.observed_late_s)
  const stage=r.induct.t<=end && end<r.packing.t?'Chờ đóng gói':
    r.packing.t<=end&&end<r.packed.t?'Đang đóng gói':r.packed.t<=end&&end<r.ready.t?'Đang phân loại':'Khác'
  assert.equal(stage,row.state_at_cutoff)
  byCutoff[stage]=(byCutoff[stage]??0)+1
}
const matrix=rows('thuc-nghiem'),aggregate=rows('tong-hop'),main=rows('so-sanh')
const loads=[...new Set(matrix.map(r=>r.load_pct))]
const seeds=[...new Set(matrix.map(r=>r.seed))]
assert.deepEqual(loads,['100','120','150'])
assert.equal(seeds.length,30)
assert(!seeds.includes(String(control.seed)))
assert.equal(matrix.length,seeds.length*loads.length*main.length)
assert.equal(aggregate.length,loads.length*main.length)
const blocks=new Map()
for(const r of matrix) {
  const group=r.load_pct+'|'+r.seed
  if(!blocks.has(group))blocks.set(group,new Map())
  blocks.get(group).set(r.plan,r)
}
for(const block of blocks.values()) {
  assert.equal(block.size,main.length)
  assert(main.every(p=>block.has(p.plan)))
  assert.equal(new Set([...block.values()].map(r=>r.orders+'|'+r.due)).size,1)
}
for(const r of aggregate) {
  const items=matrix.filter(m=>m.load_pct===r.load_pct && m.plan===r.plan)
  assert.equal(items.length,30)
  assert.equal(+r.n,items.length)
  const changes=items.map(m=>m.late-blocks.get(m.load_pct+'|'+m.seed).get('base').late)
  assert.equal(+r.min_delta_late,Math.min(...changes))
  assert.equal(+r.max_delta_late,Math.max(...changes))
  assert.equal(+r.improved_days,changes.filter(x=>x<0).length)
  for(const [col,fn] of Object.entries({
    avg_sla_pct:m=>100*(m.due-m.late)/m.due,avg_late:m=>+m.late,avg_open:m=>m.orders-m.shipped,
    avg_p95_lead_min:m=>m.p95_lead_shipped_s/60,avg_p95_pick_min:m=>m.p95_pick_s/60,
    avg_p95_pack_min:m=>m.p95_pack_s/60,avg_p95_ship_min:m=>m.p95_ship_s/60,
  })) assert(Math.abs(mean(items.map(fn))-(+r[col]))<.00051,'Bad summary value '+col)
}
const sensitivities=rows('do-nhay-san-pham')
assert.equal(sensitivities.length,240)
const otherSeeds=[...new Set(sensitivities.map(r=>r.seed))]
assert.equal(otherSeeds.length,30)
assert(otherSeeds.every(s=>!seeds.includes(s)&&Number(s)!==control.seed))
const sensitivity=[]
for(const plan of ['base','transfer','flexible','balanced']){
  const cases=otherSeeds.map(seed=>{
    const pair=sensitivities.filter(r=>r.seed===seed&&r.plan===plan)
    assert.equal(pair.length,2)
    const [old,next]=[0,1].map(extra=>pair.find(r=>+r.extra_units_per_order===extra))
    assert.equal(old.orders,next.orders)
    assert.equal(old.due,next.due)
    return [old,next]
  })
  const avg=fn=>Number(mean(cases.map(([a,b])=>fn(a,b))).toFixed(3))
  sensitivity.push({plan,n:cases.length,originalSla:avg(a=>+a.sla_pct),extraSla:avg((a,b)=>+b.sla_pct),
    deltaLate:avg((a,b)=>b.late-a.late),moreLate:cases.filter(([a,b])=>+b.late>+a.late).length,
    extraP95LeadMin:avg((a,b)=>b.p95_lead_shipped_s/60),extraOpen:avg((a,b)=>b.orders-b.shipped)})
}
const report={seed:control.seed,verified:true,eventCount:events.length,sources,counts,sensitivity,
  resources:byResource.size,maxVehicleLoad,queueCheck,p95Lead,byCutoff,
  experiments:{cases:matrix.length,seeds:seeds.length,pairedGroups:blocks.size,plans:main.length,summaries:aggregate.length}}
writeFileSync(root+'kiem-chung.json',JSON.stringify(report,null,2)+'\n')
console.log('CSV reconciliation passed',report)
