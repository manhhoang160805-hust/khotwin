import { BASE, EVENTS, MILESTONES, asDemand, clock, type Shift } from './model'
import { metrics, quantile } from './metrics'
import { simulate } from './simulate'
import { csv } from './csv'

// Compare a separate reconstruction to the immutable log. Only OMS inputs are reused.
// Missing events remain missing. They never enter the residuals as zero.
export function validateTrace(log:Shift) {
  const reconstruction=simulate(log.orders.map(asDemand),BASE)
  const pairs=log.orders.map(o=>({observed:o,predicted:reconstruction.orderById.get(o.id)!}))
  const steps=MILESTONES.slice(1).map(step=>{
    const residuals:number[]=[]
    let recordedOnly=0,simulatedOnly=0,neither=0,worst='',maximum=-1
    for(const {observed,predicted} of pairs) {
      const x=observed[step],y=predicted[step]
      if(!Number.isFinite(x)) {
        if(Number.isFinite(y)) simulatedOnly++
        else neither++
      } else if(!Number.isFinite(y)) recordedOnly++
      else {
        const diff=y-x
        residuals.push(diff)
        if(Math.abs(diff)>maximum) {maximum=Math.abs(diff);worst=observed.id}
      }
    }
    const n=residuals.length,abs=residuals.map(Math.abs)
    return {step,label:EVENTS[step],n,recordedOnly,simulatedOnly,neither,
      mae:n?abs.reduce((a,b)=>a+b,0)/n:null,bias:n?residuals.reduce((a,b)=>a+b,0)/n:null,
      p95:quantile(abs,.95),worst,maximum:n?maximum:null}
  })
  return {steps,pairs,recorded:metrics(log),simulated:metrics(reconstruction)}
}
export function residualCsv(result:ReturnType<typeof validateTrace>) {
  return csv(['order_id','event','log_time','model_time','model_minus_log_s'],
    result.pairs.flatMap(({observed,predicted})=>result.steps.map(({step})=>{
      const x=observed[step],y=predicted[step]
      return [observed.id,step,Number.isFinite(x)?clock(x,true):'',Number.isFinite(y)?clock(y,true):'',
        Number.isFinite(y-x)?y-x:'']
    })))
}
