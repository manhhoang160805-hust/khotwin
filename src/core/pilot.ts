import { CSV_LIMIT, MAX_ORDERS, csv, importLog, readCsvRows } from './csv'
import { BASE, END, type Demand } from './model'
import { queueProfile, sla } from './metrics'
import { simulate } from './simulate'

// A fixed, preregistered comparison. Do not select a policy from the held-out data.
export const PILOT = { total:20, tests:10, required:8, coverage:99, ratePp:2, waitSeconds:300 } as const
export const MANIFEST='doi-soat.csv'
export type SourceFile = {name:string;size:number;text:()=>Promise<string>}
export type Control = {
  id:string; split:'fit'|'test'; load:'normal'|'peak'; origin:'sample'|'external'
  orders:number; units:number; shipped:number; met:number
}
const fields=['shift_id','split','load','origin','orders','units','shipped','on_time']
function controlColumns(r:Control) {
  return [r.id,r.split,r.load,r.origin,r.orders,r.units,r.shipped,r.met]
}
export function controlCsv(rows:Control[]) {return csv(fields,rows.map(controlColumns))}
export function parseControls(text:string):Control[] {
  const seen=new Set<string>()
  const entries=readCsvRows(text,fields,PILOT.total).map((r,i):Control=>{
    const id=r.shift_id
    if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/.test(id)||id.toLowerCase()+'.csv'===MANIFEST)
      throw Error('Dòng '+(i+2)+' · Mã ca phải bắt đầu bằng chữ Latin hoặc số, dài tối đa 24 ký tự. Có thể dùng - và _.')
    if(seen.has(id.toLowerCase()))throw Error('Mã ca bị lặp · '+id)
    seen.add(id.toLowerCase())
    if(r.split!=='fit'&&r.split!=='test') throw Error(id+' · Nhóm phải là fit hoặc test.')
    if(r.load!=='normal'&&r.load!=='peak')throw Error(id+' · Mức tải phải là normal hoặc peak.')
    if(r.origin!=='sample'&&r.origin!=='external')throw Error(id+' · Nguồn phải là sample hoặc external.')
    function count(key:string,low:number,high:number) {
      const n=Number(r[key])
      if(!/^\d+$/.test(r[key])||n<low||n>high)throw Error(id+' · '+key+' cần số nguyên từ '+low+' đến '+high+'.')
      return n
    }
    const orders=count('orders',1,MAX_ORDERS),shipped=count('shipped',1,orders)
    return {id,split:r.split,load:r.load,origin:r.origin,orders,shipped,
      units:count('units',orders,orders*99),met:count('on_time',0,shipped)}
  })
  const tests=entries.filter(r=>r.split==='test')
  if(entries.length!==PILOT.total||tests.length!==PILOT.tests)
    throw Error('Cần đúng 10 ca tham chiếu (fit) và 10 ca kiểm tra (test).')
  if(new Set(tests.map(r=>r.load)).size!==2)throw Error('Nhóm kiểm tra phải có ca thường và ca cao điểm.')
  if(new Set(entries.map(r=>r.origin)).size!==1)throw Error('Không được trộn ca mẫu với dữ liệu bên ngoài.')
  return entries
}

// Thresholds use integer cross-products. A displayed rounded value never determines a pass.
export function comparePilot(due:number,observedMet:number,modelMet:number,observedP95:number,modelP95:number) {
  if(due<=0)throw Error('Không có đơn đến hạn trong ca.')
  const delta=(modelMet-observedMet)*100,wait=modelP95-observedP95
  const rateOk=Math.abs(delta)<=PILOT.ratePp*due,waitOk=Math.abs(wait)<=PILOT.waitSeconds
  return {observedRate:observedMet*100/due,modelRate:modelMet*100/due,deltaPp:delta/due,
    observedP95,modelP95,deltaSeconds:wait,rateOk,waitOk,pass:rateOk&&waitOk}
}
type Measurement=ReturnType<typeof comparePilot> & {modelMet:number;modelShipped:number}
export type PilotRow=Control & {
  logOrders?:number;logUnits?:number;logShipped?:number;logMet?:number;repeats?:number
  due?:number;coverage?:number;errors:string[];score?:Measurement
}
export function summarizePilot(rows:PilotRow[]) {
  const tests=rows.filter(r=>r.split==='test')
  const ok=(r:PilotRow)=>!r.errors.length&&!!r.score
  const valid=rows.filter(ok).length
  const blocked=rows.length!==PILOT.total||tests.length!==PILOT.tests||valid!==PILOT.total
  const scored=(list:PilotRow[])=>list.filter(r=>ok(r)&&r.score!.pass).length
  const passed=scored(tests),peak=tests.filter(r=>r.load==='peak'),normal=tests.filter(r=>r.load==='normal')
  const status=blocked?'blocked':passed>=PILOT.required?'pass':'fail'
  return {status,passed,valid,peak:{passed:scored(peak),total:peak.length},normal:{passed:scored(normal),total:normal.length}}
}
// Use the entire sorted multiset, ignoring renamed orders, waves, files and reordering.
function demandKey(orders:Demand[]) {
  return orders.map(o=>[o.at,o.due,o.service,o.qty,o.aisle,o.bay].join(',')).sort().join('|')
}
export async function readPilotLog(file:SourceFile) {
  if(file.size>CSV_LIMIT)throw Error('Nhật ký vượt 8 MiB.')
  return importLog(await file.text())
}
function assess(row:PilotRow,source:ReturnType<typeof importLog>,seen:Map<string,PilotRow>) {
  const {shift,demand,repeats}=source
  const key=demandKey(demand),previous=seen.get(key)
  if(previous) {
    row.errors.push('Trùng bộ đơn với '+previous.id+'.')
    previous.errors.push('Trùng bộ đơn với '+row.id+'.')
    delete previous.score
  } else seen.set(key,row)
  const recorded=sla(shift.orders)
  const sent=shift.orders.filter(o=>o.shipped<=END).length
  const units=demand.reduce((n,o)=>n+o.qty,0)
  Object.assign(row,{logOrders:demand.length,logUnits:units,logShipped:sent,logMet:recorded.met,
    repeats,due:recorded.due,coverage:sent*100/row.shipped})
  if(demand.length!==row.orders)row.errors.push('Số đơn lệch bảng đối soát.')
  if(units!==row.units)row.errors.push('Số sản phẩm lệch bảng đối soát.')
  if(!recorded.due)row.errors.push('Chưa có đơn đến hạn.')
  if(sent>row.shipped)row.errors.push('Số đơn xuất vượt tổng khai báo.')
  if(sent*100<PILOT.coverage*row.shipped)row.errors.push('Độ phủ đơn đã xuất dưới 99%.')
  // The independent TMS control, not incomplete event data, supplies the SLA numerator.
  // Only missing final departure scans can be tolerated. Never infer an unobserved pack time.
  const gap=row.shipped-sent, extra=row.met-recorded.met
  const ready=shift.orders.filter(o=>o.shipped>END&&o.ready<=END)
  const possible=ready.filter(o=>o.ready<=o.due&&o.due<=END).length
  if(gap>ready.length)row.errors.push('Thiếu mốc trước khi xuất, không thể đối chiếu chờ gói.')
  if(extra<0||extra>Math.min(gap,possible))row.errors.push('Số đơn đúng hạn mâu thuẫn với nhật ký.')
  if(row.errors.length)return
  const model=simulate(demand,BASE),predicted=sla(model.orders)
  const measured=queueProfile(shift.orders,'pack').p95,estimated=queueProfile(model.orders,'pack').p95
  if(measured===null||estimated===null){row.errors.push('Thiếu dữ liệu tính P95 chờ gói.');return}
  row.score={...comparePilot(recorded.due,row.met,predicted.met,measured,estimated),
    modelMet:predicted.met,modelShipped:model.orders.filter(o=>o.shipped<=END).length}
}
// Only one raw log is decoded at a time. Keep aggregates and file handles, never all 20 event streams.
export async function runPilot(files:SourceFile[],progress?:(n:number)=>void|Promise<void>) {
  const byName=new Map<string,SourceFile>()
  for(const file of files) {
    const name=file.name.toLowerCase()
    if(byName.has(name))throw Error('Có hai tệp cùng tên. Chọn lại một bộ duy nhất.')
    byName.set(name,file)
  }
  const control=byName.get(MANIFEST)
  if(!control)throw Error('Chọn cùng lúc doi-soat.csv và 20 tệp nhật ký CSV.')
  if(control.size>65536)throw Error('Bảng đối soát vượt 64 KiB.')
  const items=parseControls(await control.text())
  const names=new Set(items.map(r=>r.id.toLowerCase()+'.csv'))
  if([...byName.keys()].some(f=>f!==MANIFEST&&!names.has(f)))throw Error('Có tệp ngoài danh sách trong doi-soat.csv. Kiểm tra tên và mã ca.')
  const seen=new Map<string,PilotRow>(),rows:PilotRow[]=[]
  for(const item of items) {
    const row:PilotRow={...item,errors:[]}
    const file=byName.get(item.id.toLowerCase()+'.csv')
    if(!file)row.errors.push('Thiếu tệp '+item.id+'.csv.')
    else {
      try {assess(row,await readPilotLog(file),seen)}
      catch(err){row.errors.push(err instanceof Error?err.message:'Không đọc được nhật ký.')}
    }
    rows.push(row)
    await progress?.(rows.length)
  }
  return {rows,...summarizePilot(rows),origin:items[0].origin}
}
export type PilotReport=Awaited<ReturnType<typeof runPilot>>
const dec=(v:number|undefined)=>v===undefined?'':Number(v.toFixed(6))
export function pilotCsv(result:PilotReport) {
  return csv([...fields,'batch_status','test_passed','duplicates','log_orders','log_units','log_shipped',
    'coverage_pct','due','log_on_time','model_shipped','model_on_time','reference_pct','model_pct',
    'model_minus_reference_pp','reference_wait95_s','model_wait95_s','model_minus_reference_s',
    'rate_ok','wait_ok','row_status','errors'],result.rows.map(row=>{
    const s=row.score
    return [...controlColumns(row),result.status,result.status==='blocked'?'':result.passed,row.repeats??'',row.logOrders??'',row.logUnits??'',
      row.logShipped??'',dec(row.coverage),row.due??'',row.logMet??'',s?.modelShipped??'',s?.modelMet??'',
      dec(s?.observedRate),dec(s?.modelRate),dec(s?.deltaPp),s?.observedP95??'',s?.modelP95??'',s?.deltaSeconds??'',
      s?Number(s.rateOk):'',s?Number(s.waitOk):'',s?(s.pass?'pass':'fail'):'blocked',row.errors.join(' ')]
  }))
}
