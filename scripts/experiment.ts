import { mkdirSync, writeFileSync } from 'node:fs'
import { BASE, DEFAULT_SEED, type Config, type Demand } from '../src/core/model'
import { LOADS, stress } from '../src/core/load'
import { residualCsv, validateTrace } from '../src/core/validation'
import { missedDepartures, findingsCsv } from '../src/core/cutoffs'
import { generate, simulate } from '../src/core/simulate'
import { metrics } from '../src/core/metrics'
import { csv, exportDemand, exportLog } from '../src/core/csv'
import { columns, planIds, PLANS, resultRow } from '../src/core/experiments'
import { allocations, gridCsv, score } from '../src/core/search'

const root = 'output/experiments/'
mkdirSync(root,{recursive:true})
mkdirSync('public/samples',{recursive:true})
const save = (name: string, body: string) => writeFileSync(root+name,body,'utf8')
const day = generate()
const replay = simulate(day)
writeFileSync('public/samples/don-hang.csv',exportDemand(day.slice(0,48)))
writeFileSync('public/samples/nhat-ky.csv',exportLog(simulate(day.slice(0,48))))
const fixture=simulate(day.slice(0,48),{pickers:7,tables:3,capacity:20,policy:'edd'})
writeFileSync('public/samples/nhat-ky-doi-chieu.csv',exportLog(fixture))
const check=validateTrace(fixture)
save('sai-so-mau.csv',residualCsv(check))
save('sai-so-mau.json',JSON.stringify(check.steps,null,2))
save('don-goc.csv',exportDemand(day))
save('nhat-ky-goc.csv',exportLog(replay))
save('nhat-ky-cap80.csv',exportLog(simulate(day,PLANS.balanced.cfg)))
save('tre-han-goc.csv',findingsCsv(missedDepartures(replay)))
save('phan-bo-13-nguoi.csv',gridCsv(allocations().map(c=>score(day,c))))
save('ca-goc.json',JSON.stringify({seed:DEFAULT_SEED,config:BASE,metrics:metrics(replay)},
  (k,v)=>k==='changes' ? undefined : v,2))
const totals: (string|number)[][] = []
const details: (string|number)[][] = []
const summaries: (string|number)[][] = []
const calc = (d:Demand[],cfg:Config) => metrics(simulate(d,cfg))
save('suc-tai-mau.csv',csv(['load_pct','case',...columns],LOADS.flatMap(load=>
  [BASE,PLANS.balanced.cfg].map((cfg,i)=>[load,i?'B':'A',...resultRow(cfg,calc(stress(day,load),cfg))]))))

for (const id of planIds) {
  const {label,cfg} = PLANS[id]
  const m = calc(day,cfg)
  totals.push([id,label,...resultRow(cfg,m)])
}

// A paired design: reuse exactly the same demand, location and quantities across policies.
// Use separate seeds from the showcase day. Add one extra order every 5 or 2 arrivals.
for (const load of LOADS) {
  const datasets = Array.from({length:30},(_,i)=>{
    const seed = DEFAULT_SEED+i+1
    const d = stress(generate(seed),load)
    return {seed,d,ref:calc(d,BASE)}
  })
  for (const id of planIds) {
    const cfg = PLANS[id].cfg
    const runs = datasets.map(({seed,d,ref})=>{
      const m = id==='base' ? ref : calc(d,cfg)
      details.push([load,seed,id,...resultRow(cfg,m)])
      return {late:m.s.sla.late,sla:m.s.sla.rate!,diff:m.s.sla.late-ref.s.sla.late,
        t:m.queues.pack.p95!/60,p:m.queues.pick.p95!/60,s:m.queues.ship.p95!/60,
        lead:m.lead95!/60,open:m.s.at-m.s.shipped,tail:m.queues.pack.p95!-ref.queues.pack.p95!}
    })
    const mean = (k: keyof typeof runs[number])=>Number((runs.reduce((x,y)=>x+y[k],0)/runs.length).toFixed(3))
    summaries.push([load,id,runs.length,mean('late'),mean('sla'),mean('diff'),
      Math.min(...runs.map(r=>r.diff)),Math.max(...runs.map(r=>r.diff)),runs.filter(r=>r.diff<0).length,
      mean('p'),mean('t'),mean('s'),mean('lead'),mean('open'),runs.filter(r=>r.tail>0).length])
  }
}
save('so-sanh.csv',csv(['plan','label',...columns],totals))
save('thuc-nghiem.csv',csv(['load_pct','seed','plan',...columns],details))
save('tong-hop.csv',csv(['load_pct','plan','n','avg_late','avg_sla_pct','avg_delta_late','min_delta_late',
  'max_delta_late','improved_days','avg_p95_pick_min','avg_p95_pack_min','avg_p95_ship_min','avg_p95_lead_min',
  'avg_open','days_with_higher_pack_p95'],summaries))
console.log('Completed',details.length,'paired observations for',planIds.length,'scenarios.')
// A new, disjoint seed range. Make one unit more work per order. Same number of
// orders and release pattern in each pair, but a different operational assumption.
const extension:(string|number)[][]=[]
for (let i=0;i<30;i++) {
  const seed=20270001+i
  const base=generate(seed)
  for(const add of [0,1]){
    const d=base.map(o=>({...o,qty:o.qty+add}))
    if(!i&&add)save('don-them-san-pham.csv',exportDemand(d))
    for(const id of ['base','transfer','flexible','balanced'] as const) {
      const cfg=PLANS[id].cfg
      extension.push([seed,add,id,...resultRow(cfg,calc(d,cfg))])
    }
  }
}
save('do-nhay-san-pham.csv',csv(['seed','extra_units_per_order','plan',...columns],extension))
console.log('Completed',extension.length,'additional observations varying units per order.')
