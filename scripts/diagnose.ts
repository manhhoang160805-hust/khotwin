/** Post-test diagnosis on the artificial KT-10 fixture only. Do not refit or rescore the holdout. */
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { csv, importLog } from '../src/core/csv'
import { END, MILESTONES, clock, type Order } from '../src/core/model'
import { queueProfile, sla } from '../src/core/metrics'
import { simulate } from '../src/core/simulate'

const dir=new URL('../output/pilot/',import.meta.url)
const path=new URL('mau/KT-10.csv',dir)
const {shift:log,demand}=importLog(await readFile(path,'utf8'))
const recorded=sla(log.orders)
const reference=queueProfile(log.orders,'pack').p95
assert.deepEqual([recorded.due,recorded.met,reference],[316,248,3898],
  'Cần tệp KT-10 giả lập gốc. Chạy pnpm run pilot:sample để khôi phục dữ liệu mẫu.')
const results=[]
let uncapped:Order[]=[]
const examples:(string|number)[][]=[]
for(const pickers of [9,8]) for(const tables of [4,3]) for(const capacity of [68,60]) {
  const trial=simulate(demand,{pickers,tables,capacity,policy:'fifo'})
  if(capacity===68)uncapped=trial.orders
  else assert.deepEqual(trial.orders,uncapped)
  const perf=sla(trial.orders),p95=queueProfile(trial.orders,'pack').p95!
  const changed=trial.orders.filter(o=>o.shipped!==log.orderById.get(o.id)!.shipped)
  if(pickers===9&&tables===3&&capacity===68)for(const o of changed){
    const ref=log.orderById.get(o.id)!
    examples.push([o.id,o.service,clock(o.due,true),clock(ref.shipped,true),clock(o.shipped,true),
      Number(ref.shipped<=o.due),Number(o.shipped<=o.due)])
  }
  const loads=new Map<string,number>()
  let changedMilestones=0,changedStatus=0
  for(const o of trial.orders){
    const r=log.orderById.get(o.id)!
    if(o.shipped<=END)loads.set(o.truck,(loads.get(o.truck)??0)+1)
    if((o.shipped<=o.due)!==(r.shipped<=r.due))changedStatus++
    for(const k of MILESTONES)if(o[k]!==r[k])changedMilestones++
  }
  assert.equal(perf.due,recorded.due)
  assert.equal([...loads.values()].reduce((n,size)=>n+size,0),316)
  results.push({pickers,tables,capacity,met:perf.met,error_pp:Number(((perf.rate??0)-recorded.rate!).toFixed(6)),
    pack_p95_s:p95,error_wait_s:p95-reference!,different_ship_times:changed.length,
    different_on_time:changedStatus,different_milestones:changedMilestones,maximum_load:Math.max(...loads.values())})
}
for(const [i,r] of results.entries()){
  if(i%2===0)assert.deepEqual({...r,capacity:60},results[i+1])
  assert.ok(r.maximum_load<60)
}
assert.deepEqual(results.filter(r=>r.capacity===68).map(r=>[r.met,r.error_wait_s,r.different_ship_times]),
  [[299,-1637,227],[248,454,7],[298,-2106,226],[248,0,0]])
assert.equal(results.at(-1)!.different_milestones,0)
assert.deepEqual(examples.filter(r=>r[5]!==r[6]).map(r=>r[0]),['DH-00472','DH-00684'])
const out=csv(Object.keys(results[0]),results.map(r=>Object.values(r)))
await writeFile(new URL('chan-doan-kt-10.csv',dir),out,'utf8')
await writeFile(new URL('lech-chuyen-kt-10.csv',dir),csv(['order_id','service','due','log_shipped','model_9_3_shipped',
  'log_on_time','model_9_3_on_time'],examples),'utf8')
console.log('KT-10 · 8 chẩn đoán sau kiểm tra. Cùng 316 đơn, cùng FIFO, không thay đổi điểm của đợt.')
for(const r of results.filter(x=>x.capacity===68))
  console.log(r.pickers+'+'+r.tables,r.met+' đúng hạn,',r.pack_p95_s+' giây chờ gói P95,',r.different_ship_times+' đơn lệch giờ xuất.')
console.log('Kết quả trùng từng cặp khi chỉ đổi sức chở 68 và 60. Không thể suy ra định mức xe từ riêng ca này.')
