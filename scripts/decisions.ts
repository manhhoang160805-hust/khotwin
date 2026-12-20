// Distinct streams of paired synthetic demand. Same cut-off and 10-minute handover
// in every replicate. Never select a decision time by looking at that day's peak.
import { mkdirSync,writeFileSync } from 'node:fs'
import { DEFAULT_SEED, POLICIES } from '../src/core/model'
import { generate, simulate } from '../src/core/simulate'
import { LOADS, stress } from '../src/core/load'
import { decisionFields, decisionValues, lockedLate, resume, trialCsv, trialLog } from '../src/core/decision'
import { csv } from '../src/core/csv'

const dir='output/experiments/'
mkdirSync(dir,{recursive:true})
const save=(name:string,content:string)=>writeFileSync(dir+name+'.csv',content,'utf8')
const anchor=4*3600+38*60
const fields=['load_pct','seed','orders',...decisionFields]
const demo:(number|string)[][]=[],run:(number|string)[][]=[]
for(const seed of [DEFAULT_SEED,...Array.from({length:30},(_,i)=>20280001+i)]) {
  const sample=seed===DEFAULT_SEED
  const d=generate(seed)
  for(const load of LOADS){
    const shift=simulate(stress(d,load))
    const times=sample && load===100 ? [0,14400,anchor,18846,21480,27000,43200] : [anchor]
    for (const time of times) {
      const lower=lockedLate(shift,time).length
      const delays=sample&&load===100?[null,0,600,1800]:[null,600]
      for (const handover of delays)for(const policy of POLICIES) {
        const r=resume(shift,{time,policy,handover})
        const row=[load,seed,shift.orders.length,...decisionValues(r,lower)]
        if(sample)demo.push(row)
        else run.push(row)
        if(sample && time===anchor && handover===600 && policy==='cap80') {
          if(load===100) {
            save('nhat-ky-1038',trialLog(shift,r))
            save('don-1038',trialCsv(shift,r))
          }
          if(load===150)save('don-1038-tai-150',trialCsv(shift,r))
        }
      }
    }
  }
}
save('giua-ca-mau',csv(fields,demo))
save('giua-ca',csv(fields,run))
console.log('Decision trials:',demo.length,'illustrative variations,',run.length,'paired observations.')
