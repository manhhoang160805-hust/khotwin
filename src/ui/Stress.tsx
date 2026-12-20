import { useEffect, useState } from 'react'
import { Download, Gauge, Info } from 'lucide-react'
import { BASE, type Config, type Demand } from '../core/model'
import { LOADS, stress, type Load } from '../core/load'
import { columns, resultRow } from '../core/experiments'
import { csv } from '../core/csv'
import { metrics } from '../core/metrics'
import { simulate } from '../core/simulate'
import { Modal, download, fmt, min, pct } from './common'

function run(demand:Demand[],load:Load,cfg:Config,id:string){
  const sample=stress(demand,load)
  const m=metrics(simulate(sample,cfg))
  return {load,id,orders:m.s.at,late:m.s.sla.late,sla:m.s.sla.rate,
    open:m.s.at-m.s.shipped,pack:m.queues.pack.p95,lead:m.lead95,details:resultRow(cfg,m)}
}

export function Stress({demand,cfg,close}:{demand:Demand[];cfg:Config;close:()=>void}) {
  const [rows,setRows]=useState<ReturnType<typeof run>[]>([])
  const total=LOADS.length*2
  useEffect(()=>{
    let i=0,frame=0
    const entries:ReturnType<typeof run>[]=[]
    function step(){
      const base=i%2===0
      entries.push(run(demand,LOADS[Math.floor(i/2)],base?BASE:cfg,base?'A':'B'))
      setRows(entries.slice())
      if(++i<total)frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[cfg,demand,total])
  return <Modal wide title="Kiểm tra sức tải" icon={Gauge} close={close}>
    <p className="muted">So sánh ca gốc A và phương án B trên cùng bộ đơn tại từng mức tải. B có {cfg.pickers} người lấy, {cfg.tables} bàn gói, {cfg.capacity} đơn/xe, {cfg.policy.toUpperCase()}.</p>
    <div className="table-wrap stress-table"><table>
      <thead><tr><th>Tải</th><th>Ca</th><th>Đơn</th><th>Đúng hạn</th><th>Trễ</th><th>Còn mở</th><th>P95 chờ gói</th><th>P95 xử lý</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.load+r.id} className={r.id==='B'?'current':''}><td>{r.load}%</td><td>{r.id}</td><td>{fmt(r.orders)}</td>
        <td>{pct(r.sla,2)}</td><td>{fmt(r.late)}</td><td className={r.open?'warn-text':''}>{fmt(r.open)}</td>
        <td>{min(r.pack)}</td><td>{min(r.lead)}</td></tr>)}</tbody>
    </table></div>
    {rows.length<total&&<p role="status">Đang thử {rows.length} / {total} ca…</p>}
    <p className="muted">Thêm một bản sao từ đơn đầu tiên, lặp sau mỗi 5 hoặc 2 đơn. Thời điểm, vị trí, số lượng và hạn xuất giữ nguyên. Mức tăng thực tế làm tròn lên theo đơn nguyên.</p>
    <div className="callout"><Info size={16}/><span>Kết quả cho một bộ đơn. Xem cả số đơn còn mở khi đọc P95 xử lý vì chỉ đơn đã xuất được tính. Thử tải không thay đổi ca đang xem.</span></div>
    <button className="secondary full" disabled={rows.length<total} onClick={()=>download('khotwin-suc-tai.csv',
      csv(['load_pct','case',...columns],rows.map(r=>[r.load,r.id,...r.details])))}><Download size={15}/> Xuất sáu lần chạy</button>
  </Modal>
}
