import { performance } from 'node:perf_hooks'
import { mkdirSync, writeFileSync } from 'node:fs'
import { arch, platform } from 'node:os'
import { generate, simulate } from '../src/core/simulate'
import { metrics, quantile, snapshot } from '../src/core/metrics'
import { exportLog, importLog } from '../src/core/csv'
import { allocations, rank, score } from '../src/core/search'
import { END, POLICIES } from '../src/core/model'
import { resume } from '../src/core/decision'

const d=generate(),s=simulate(d),log=exportLog(s)
let checksum=0
function sample(name:string,n:number,batch:number,measure:(i:number)=>number) {
  const ms:number[]=[]
  for(let i=-3;i<n;i++) {
    const at=performance.now()
    for(let j=0;j<batch;j++)checksum+=measure((i+3)*batch+j)
    if(i>=0)ms.push((performance.now()-at)/batch)
  }
  return {name,n,batch,medianMs:+quantile(ms,.5)!.toFixed(4),p95Ms:+quantile(ms,.95)!.toFixed(4)}
}
const tests=[
  sample('simulate_and_metrics',50,1,()=>metrics(simulate(d)).s.sla.met),
  sample('snapshot',100,30,i=>snapshot(s,(i*229)%END).at),
  sample('import_log',30,1,()=>importLog(log).shift.events.length),
  sample('rank_24',12,1,()=>rank(allocations().map(c=>score(d,c)),'deadline')[0].p95??0),
  sample('six_mid_shift',20,1,()=>[null,600].flatMap(handover=>POLICIES.map(policy=>
    resume(s,{time:16680,policy,handover}).late)).reduce((a,b)=>a+b,0)),
]
const data={node:process.version,platform:platform(),architecture:arch(),orders:d.length,events:s.events.length,
  warmupBatches:3,checksum,tests}
mkdirSync('output/experiments',{recursive:true})
writeFileSync('output/experiments/thoi-gian.json',JSON.stringify(data,null,2)+'\n')
console.table(tests)
