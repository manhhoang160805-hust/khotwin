import { exportLog } from './csv'
import { pad, type Demand } from './model'
import { MANIFEST, controlCsv, type Control, type SourceFile } from './pilot'
import { generate, simulate } from './simulate'

// A functional test deliberately changes the simulated observation process.
// The first ten reference logs are diagnostics, never used to select parameters.
export function sampleDemand(i:number) {
  const peak=(i%10)>=6
  const waves=peak?['W-06','W-07']:['W-01','W-02']
  const demand=generate(20290001+i).filter(o=>waves.includes(o.wave))
  return {demand,peak}
}
function sampleLog(i:number,demand:Demand[],peak:boolean) {
  const observed=simulate(demand,{pickers:i%2?8:9,tables:peak?3:4,policy:'fifo',capacity:60})
  return {body:exportLog(observed),met:observed.orders.filter(o=>o.shipped<=o.due).length,
    shipped:observed.orders.filter(o=>Number.isFinite(o.shipped)).length}
}
export function memoryFile(name:string,body:string):SourceFile {
  return {name,size:new TextEncoder().encode(body).length,text:async()=>body}
}
export function pilotSamples():SourceFile[] {
  const controls:Control[]=[],files:SourceFile[]=[]
  for(let i=0;i<20;i++){
    const {demand,peak}=sampleDemand(i),{body,met,shipped}=sampleLog(i,demand,peak)
    const id=(i<10?'HC-':'KT-')+pad(i%10+1)
    controls.push({id,split:i<10?'fit':'test',origin:'sample',load:peak?'peak':'normal',
      orders:demand.length,units:demand.reduce((n,o)=>n+o.qty,0),shipped,met})
    files.push(memoryFile(id+'.csv',body))
  }
  return [memoryFile(MANIFEST,controlCsv(controls)),...files]
}
