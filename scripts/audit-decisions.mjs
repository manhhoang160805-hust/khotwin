// Audit the mid-shift experiments using only normalized files. No simulator imports.
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import Papa from 'papaparse'
const root='output/experiments/'
const read=name=>{
  const {data,errors}=Papa.parse(readFileSync(root+name+'.csv','utf8'),{header:true,skipEmptyLines:true})
  assert.equal(errors.length,0,name)
  return data
}
const sec=v=>v?v.split(':').map(Number).reduce((a,n)=>a*60+n,0)-21600:Infinity
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length
const round=n=>Number(n.toFixed(3))
const stamp='10:38:00',t=sec(stamp),end=43200
const example=read('giua-ca-mau'),matrix=read('giua-ca')
const traceA=read('nhat-ky-goc'),traceB=read('nhat-ky-1038')
const prior=traceA.filter(x=>sec(x.time)<=t)
assert.deepEqual(traceB.filter(x=>sec(x.time)<=t),prior)
const index=events=>{
  const map=new Map()
  for(const x of events){
    assert(!map.has(x.event_id))
    map.set(x.event_id,x)
  }
  return map
}
const a=index(traceA),b=index(traceB)
let finalReturn=t+1
const loads=new Map()
for(const e of traceA){
  const when=sec(e.time)
  if(e.event==='start'&&when<=t) {
    for(const k of ['scan','picked','induct'])assert.deepEqual(b.get(e.ref+'.'+k),a.get(e.ref+'.'+k))
    if(e.resource==='NV-09')finalReturn=Math.max(finalReturn,sec(a.get(e.ref+'.picked').time))
  }
  if(e.event==='packing'&&when<=t) {
    for(const k of ['packed','ready'])assert.deepEqual(b.get(e.ref+'.'+k),a.get(e.ref+'.'+k))
  }
  if(e.event==='shipped'&&when-120<=t)assert.deepEqual(b.get(e.event_id),e)
}
let firstDesk=Infinity
for(const e of traceB){
  if(e.event==='start'&&e.resource==='NV-09')assert(sec(e.time)<=t)
  if(e.event==='packing'&&e.resource==='DG-05') firstDesk=Math.min(firstDesk,sec(e.time))
  if(e.event==='shipped'){
    assert.equal(e.time,b.get(e.resource+'.leave').time)
    assert(sec(b.get(e.ref+'.ready').time)<=sec(e.time)-120)
    if(sec(e.time)-120<=t)assert.deepEqual(a.get(e.event_id),e)
    loads.set(e.resource,(loads.get(e.resource)??0)+1)
  }
}
assert(Math.max(...loads.values())<=68)
assert(firstDesk>=finalReturn+600)
assert.equal(example.length,96)
assert.equal(matrix.length,540)
const seeds=[...new Set(matrix.map(x=>x.seed))]
assert.equal(seeds.length,30)
const earlier=new Set(['20261219',...['thuc-nghiem','do-nhay-san-pham'].flatMap(name=>read(name).map(r=>r.seed))])
assert(seeds.every(s=>!earlier.has(s)))
const code=r=>r.policy+'_'+(r.handover_s||'stay')
const groups=new Map()
for(const row of [...example,...matrix]){
  const key=[row.seed,row.load_pct,row.decision].join('/')
  if(!groups.has(key))groups.set(key,new Map())
  const group=groups.get(key)
  assert(!group.has(code(row)))
  group.set(code(row),row)
  assert(Math.abs(+row.sla_pct-100*(1-row.late/row.due))<0.000006)
  assert(+row.late>=+row.locked_late)
}
for(const group of groups.values()){
  const base=group.get('fifo_stay')
  assert(base)
  assert.equal(group.size,base.seed==='20261219'&&base.load_pct==='100'?12:6)
  for(const row of group.values()) {
    for(const field of ['orders','due','locked_late'])assert.equal(row[field],base[field])
    assert.equal(+row.late,+base.late-row.rescued+Number(row.new_late))
    if(!row.handover_s)assert(!row.desk_05_from)
    else if(row.desk_05_from)assert(sec(row.desk_05_from)>=sec(row.decision)+1+Number(row.handover_s))
  }
}
for(const row of example.filter(r=>r.load_pct==='100')){
  const time=sec(row.decision)
  const closed=traceA.filter(e=>e.event==='at' && sec(e.time)<=time && sec(e.due)<=end &&
    Math.floor(sec(e.due)/1200)*1200-120<=time && sec(a.get(e.ref+'.shipped').time)>sec(e.due))
  assert.equal(closed.length,+row.locked_late)
}
for(const [file,load] of [['don-1038',100],['don-1038-tai-150',150]]){
  const details=read(file)
  const expected=groups.get('20261219/'+load+'/'+stamp).get('cap80_600')
  assert.equal(+expected.orders,new Set(details.map(d=>d.order_id)).size)
  if(load===100)assert.equal(sec(expected.desk_05_from),finalReturn+600)
  let rescued=0,added=0,late=0
  for(const d of details){
    const due=sec(d.due),was=sec(d.shipped_a),now=sec(d.shipped_trial)
    const old=due<=end&&was>due,bad=due<=end&&now>due
    if(load===100){
      assert.equal(d.shipped_a,a.get(d.order_id+'.shipped').time)
      assert.equal(d.shipped_trial,b.get(d.order_id+'.shipped').time)
    }
    if(Math.min(was,now)-120<=t)assert.equal(was,now)
    assert.equal(+d.rescued,Number(old&&!bad))
    assert.equal(+d.new_late,Number(!old&&bad))
    rescued+=+d.rescued;added+=+d.new_late;late+=Number(bad)
  }
  assert.deepEqual([rescued,added,late],[+expected.rescued,+expected.new_late,+expected.late])
}
const summary=[]
for(const level of ['100','120','150']){
  const data=matrix.filter(r=>r.load_pct===level)
  for(const id of ['fifo_stay','edd_stay','cap80_stay','fifo_600','edd_600','cap80_600']){
    const subset=data.filter(r=>code(r)===id)
    assert.equal(subset.length,30)
    assert.equal(new Set(subset.map(r=>r.seed)).size,30)
    const mean=fn=>round(avg(subset.map(fn)))
    const delta=subset.map(r=>r.new_late-r.rescued)
    summary.push({load_pct:+level,plan:id,n:30,
      avg_sla_pct:mean(r=>100*(1-r.late/r.due)),avg_late:mean(r=>+r.late),
      avg_rescued:mean(r=>+r.rescued),avg_new_late:mean(r=>+r.new_late),
      avg_open:mean(r=>+r.open),avg_p95_lead_min:mean(r=>+r.p95_lead_shipped_s/60),
      min_delta_late:Math.min(...delta),max_delta_late:Math.max(...delta),
      better:delta.filter(n=>n<0).length,equal:delta.filter(n=>n===0).length,
      worse:delta.filter(n=>n>0).length,at_lower_bound:subset.filter(r=>r.late===r.locked_late).length})
  }
}
const report={verified:true,originalEvents:prior.length,decision:stamp,finalReturn,firstDesk,exampleCases:example.length,
  pairedCases:matrix.length,pairedSeeds:seeds.length,pairedGroups:90,summary}
writeFileSync(root+'giua-ca-tong-hop.csv','\ufeff'+Papa.unparse(summary))
writeFileSync(root+'giua-ca-kiem-chung.json',JSON.stringify(report,null,2)+'\n')
console.log('Mid-shift audit passed:',prior.length,'immutable events,',matrix.length,'paired trials,',summary.length,'groups.')
