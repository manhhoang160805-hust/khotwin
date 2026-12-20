import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import Papa from 'papaparse'
import { exportLog } from '../src/core/csv'
import { END, asDemand, type Demand } from '../src/core/model'
import { comparePilot, controlCsv, MANIFEST, parseControls, pilotCsv, runPilot, type Control, type SourceFile } from '../src/core/pilot'
import { memoryFile, pilotSamples, sampleDemand } from '../src/core/pilotSamples'
import { simulate } from '../src/core/simulate'

const samples=pilotSamples()
const controls=async()=>parseControls(await samples[0].text())
const batch=(rows:Control[],logs=samples.slice(1))=>[memoryFile(MANIFEST,controlCsv(rows)),...logs]
const replace=(id:string,text:string,files=samples)=>files.map(f=>f.name===id+'.csv'?memoryFile(f.name,text):f)
const source=async(id:string)=>samples.find(f=>f.name===id+'.csv')!.text()
const sampleResults=runPilot(samples)

test('Pilot keeps reference and test shifts apart, including a hidden operational change at peak load',async()=>{
  const result=await sampleResults
  assert.equal(result.origin,'sample')
  assert.deepEqual([result.status,result.valid,result.passed],['fail',20,6])
  assert.deepEqual(result.normal,{passed:6,total:6})
  assert.deepEqual(result.peak,{passed:0,total:4})
  assert.deepEqual(result.rows.slice(-4).map(r=>r.score!.deltaSeconds),[-2013,-1718,-2170,-1637])
  const r=result.rows.at(-1)!
  assert.deepEqual([r.met,r.score!.modelMet,r.due,r.score!.observedP95,r.score!.modelP95],[248,299,316,3898,2261])
  const encoded=pilotCsv(result)
  const values=Papa.parse<Record<string,string>>(encoded,{header:true}).data
  assert.equal(values.length,20)
  assert.equal(values[19].model_minus_reference_s,'-1637')
  assert.equal(values[19].batch_status,'fail')
  assert.equal(values[19].row_status,'fail')
  assert.equal(values[19].origin,'sample')
  assert.equal(values[19].model_minus_reference_pp,'16.139241')
  assert.ok(!encoded.includes('DH-'))
})

test('Pilot thresholds include both boundaries, preserve signs, and do not round into a pass',()=>{
  for(const sign of [-1,1]){
    const s=comparePilot(100,50,50+sign*2,1200,1200+sign*300)
    assert.deepEqual([s.pass,s.deltaPp,s.deltaSeconds],[true,sign*2,sign*300])
    assert.equal(comparePilot(100,50,50+sign*2,1200,1200+sign*301).pass,false)
    const justOver=comparePilot(4999,200,200+sign*100,45,45)
    assert.equal(Math.abs(justOver.deltaPp).toFixed(2),'2.00')
    assert.equal(justOver.pass,false)
  }
  assert.throws(()=>comparePilot(0,0,0,0,0),/đến hạn/)
})

test('The control file must have one origin, two exact splits, unique IDs and both test loads',async()=>{
  const rows=await controls()
  const bad=(change:Partial<Control>,re:RegExp)=>assert.throws(
    ()=>parseControls(controlCsv([{...rows[0],...change},...rows.slice(1)])),re)
  bad({origin:'external'},/trộn/)
  bad({split:'test'},/đúng 10/)
  bad({id:'hc-02'},/lặp/)
  bad({id:'hai ca'},/Mã ca/)
  bad({id:'doi-soat'},/Mã ca/)
  bad({orders:12.5},/orders/)
  bad({units:1},/units/)
  bad({met:5000},/on_time/)
  bad({shipped:0},/shipped/)
  assert.throws(()=>parseControls(controlCsv(rows.map(r=>({...r,load:'peak'})))),/thường/)
  assert.throws(()=>parseControls(controlCsv(rows.slice(1))),/đúng 10/)
  await assert.rejects(runPilot(samples.slice(1)),/doi-soat.csv/)
  await assert.rejects(runPilot([...samples,samples[4]]),/cùng tên/)
  await assert.rejects(runPilot([...samples,memoryFile('extra.csv','')]),/ngoài danh sách/)
  await assert.rejects(runPilot([{...samples[0],size:65537},...samples.slice(1)]),/64 KiB/)
})

test('A missing, oversized or inconsistent reference log blocks the batch even with valid test files',async()=>{
  const rows=await controls()
  rows[0].units++
  rows[1].met--
  rows[2].orders++
  const logs=samples.slice(1).filter(f=>f.name!=='HC-05.csv')
  logs[3]={...logs[3],size:8*1024*1024+1,text:async()=>{throw Error('must not read')}}
  const res=await runPilot(batch(rows,logs))
  assert.deepEqual([res.status,res.valid,res.passed],['blocked',15,6])
  const csv=Papa.parse<Record<string,string>>(pilotCsv(res),{header:true}).data
  assert.ok(csv.every(row=>row.batch_status==='blocked'&&row.test_passed===''))
  const errs=res.rows.map(r=>r.errors.join(' '))
  for(const [i,re] of [/sản phẩm/,/đúng hạn/,/Số đơn lệch/,/8 MiB/,/Thiếu tệp/].entries()) {
    assert.match(errs[i],re);assert.equal(res.rows[i].score,undefined)
  }
})

test('Reordered records and renamed order IDs cannot disguise reuse across groups',async()=>{
  const rows=await controls()
  rows[10]={...rows[0],split:'test',id:'KT-01'}
  const [title,...body]=(await source('HC-01')).split('\r\n')
  const log=[title,...body.reverse()].join('\r\n').replaceAll('DH-','RECODED-')
  const res=await runPilot(replace('KT-01',log,batch(rows)))
  assert.equal(res.status,'blocked')
  assert.equal(res.valid,18)
  for(const i of [0,10]) {
    assert.equal(res.rows[i].score,undefined)
    assert.match(res.rows[i].errors[0],/Trùng bộ đơn/)
  }
})

test('Exact duplicates are counted, contradictory duplicates are quarantined with a reason',async()=>{
  const text=await source('KT-02')
  const event=text.split('\r\n').find(r=>r.includes('.shipped,'))!
  const good=text+'\r\n'+event
  const conflict=(await source('KT-01')).split('\r\n').find(r=>r.includes('.shipped,'))!
  const bad=(await source('KT-01'))+'\r\n'+conflict.replace('SHIP','PACK')
  const res=await runPilot(replace('KT-01',bad,replace('KT-02',good)))
  assert.equal(res.status,'blocked')
  assert.equal(res.rows[11].repeats,1)
  assert.equal(res.rows[11].score?.pass,true)
  assert.match(res.rows[10].errors[0],/event_id/)
})

test('99 of 100 complete shipments are accepted with an independent SLA count, 98 are blocked',async()=>{
  const demand=sampleDemand(10).demand.slice(0,100)
  const log=exportLog(simulate(demand))
  const rows=await controls()
  rows[10]={...rows[10],orders:100,units:demand.reduce((n,d)=>n+d.qty,0),shipped:100,met:100}
  function drop(n:number) {
    return log.split('\r\n').filter(r=>!r.includes('.shipped,')||--n<0).join('\r\n')
  }
  const first=(await runPilot(replace('KT-01',drop(1),batch(rows)))).rows[10]
  assert.deepEqual([first.logMet,first.met,first.coverage,first.score?.observedRate,first.score?.pass],[99,100,99,100,true])
  const second=(await runPilot(replace('KT-01',drop(2),batch(rows)))).rows[10]
  assert.equal(second.coverage,98)
  assert.equal(second.score,undefined)
  assert.match(second.errors.join(' '),/99%/)
  const ref=log.split('\r\n').find(row=>row.includes('.shipped,'))!.split('.')[0]
  const missingReady=drop(1).split('\r\n').filter(r=>!r.startsWith(ref+'.ready,')).join('\r\n')
  const third=(await runPilot(replace('KT-01',missingReady,batch(rows)))).rows[10]
  assert.match(third.errors.join(' '),/Thiếu mốc/)
})

test('Eight out of ten suffice. Failures on reference shifts do not count toward the ten.',async()=>{
  const inputs=await controls()
  const logs=samples.slice(1)
  for(const i of [6,7]){
    const {demand}=sampleDemand(10+i)
    const shift=simulate(demand)
    inputs[10+i].met=shift.orders.filter(o=>o.shipped<=o.due&&o.due<=END).length
    logs[10+i]=memoryFile(inputs[10+i].id+'.csv',exportLog(shift))
  }
  const seq:number[]=[]
  const result=await runPilot(batch(inputs,logs),n=>{seq.push(n)})
  assert.deepEqual([result.status,result.passed],['pass',8])
  assert.equal(result.rows.slice(0,10).filter(r=>r.score?.pass).length,6)
  assert.deepEqual(seq,Array.from({length:20},(_,i)=>i+1))
  assert.equal((await runPilot(batch(inputs,logs.slice(1)))).status,'blocked')
  inputs[16].met=(await controls())[16].met
  logs[16]=samples[17]
  const below=await runPilot(batch(inputs,logs))
  assert.deepEqual([below.status,below.passed],['fail',7])
})

test('Actual sample files on disk reproduce the browser report and independent P95 and SLA tallies',async()=>{
  const disk:SourceFile[]=await Promise.all(samples.map(async file=>{
    const body=await readFile('output/pilot/mau/'+file.name,'utf8')
    return memoryFile(file.name,body)
  }))
  const res=await runPilot(disk)
  assert.equal(pilotCsv(res),await readFile('output/pilot/ket-qua.csv','utf8'))
  assert.equal(pilotCsv(res),pilotCsv(await sampleResults))
  const time=(s:string)=>s.split(':').map(Number).reduce((total,v)=>total*60+v,0)
  for(const row of res.rows) {
    const text=await disk.find(f=>f.name===row.id+'.csv')!.text()
    const raw=Papa.parse<Record<string,string>>(text,{header:true}).data
    const byId=new Map(raw.map(e=>[e.event_id,time(e.time)]))
    const releases=raw.filter(e=>e.event==='at')
    const waits=releases.map(e=>byId.get(e.ref+'.packing')!-byId.get(e.ref+'.induct')!).sort((a,b)=>a-b)
    assert.equal(waits[Math.ceil(waits.length*.95)-1],row.score?.observedP95)
    assert.equal(releases.filter(e=>byId.get(e.ref+'.shipped')!<=time(e.due)).length,row.met)
  }
})

test('No due order means a blocked shift, even if the log covers every shipped order',async()=>{
  const base=simulate(sampleDemand(11).demand.slice(0,5))
  const demand:Demand[]=base.orders.map(o=>({...asDemand(o),due:END+90}))
  const control=await controls()
  control[11]={...control[11],orders:5,units:demand.reduce((n,d)=>n+d.qty,0),shipped:5,met:0}
  const res=await runPilot(replace('KT-02',exportLog(simulate(demand)),batch(control)))
  assert.equal(res.status,'blocked')
  assert.match(res.rows[11].errors.join(' '),/đến hạn/)
  assert.equal(res.rows[11].score,undefined)
})
