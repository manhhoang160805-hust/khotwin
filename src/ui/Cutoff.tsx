import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ClockAlert, Download, LocateFixed } from 'lucide-react'
import { END, clock, zoneOf, type Shift } from '../core/model'
import { missedDepartures, findingsCsv } from '../core/cutoffs'
import { IconButton, download, fmt, min, type Inspect } from './common'

export function Cutoff({shift,inspect}:{shift:Shift;inspect:Inspect}) {
  const facts=useMemo(()=>missedDepartures(shift),[shift])
  const [phase,setPhase]=useState(''),[page,setPage]=useState(0)
  if(!facts.length) return null
  const groups=Array.from(new Set(facts.map(r=>r.phase))).map(p=>({phase:p,n:facts.filter(r=>r.phase===p).length})).sort((a,b)=>b.n-a.n)
  const display=phase?facts.filter(r=>r.phase===phase):facts
  const pages=Math.ceil(display.length/6)
  return <section className="card cutoff-card">
    <div className="title-row"><h2><ClockAlert/>Đơn trễ đang ở đâu khi chốt xe?</h2>
      <button className="text-link" onClick={()=>download('khotwin-tre-han.csv',findingsCsv(display))}><Download size={15}/>Xuất {fmt(display.length)} đơn</button></div>
    <p className="muted">Tìm chuyến cuối cùng có thể xuất đúng hạn cho từng đơn. Xe chốt nhận trước 2 phút. Trạng thái lúc đó giúp khoanh vùng điều tra. Chọn một đơn để xem lại.</p>
    <div className="phase-filter">
      {[{phase:'',n:facts.length},...groups].map(g=><button key={g.phase} aria-pressed={g.phase===phase}
        onClick={()=>{setPage(0);setPhase(g.phase)}}>{g.phase||'Tất cả'} <strong>{fmt(g.n)}</strong></button>)}
    </div>
    <div className="table-wrap"><table>
      <thead><tr><th>Đơn hàng</th><th>Hạn xuất</th><th>Chốt nhận</th><th>Trạng thái lúc chốt</th><th>Giờ xuất</th><th>Trễ đã ghi nhận</th><th>Xem lại</th></tr></thead>
      <tbody>{display.slice(page*6,page*6+6).map(r=>{
        const o=r.order,t=Number.isFinite(r.cutoff)?r.cutoff:o.at
        const open=()=>inspect({kind:'order',id:o.id},{time:t,view:zoneOf(o,t),replace:true})
        return <tr key={o.id} onClick={open}><td>{o.id}</td><td>{clock(o.due,true)}</td><td>{clock(r.cutoff,true)}</td>
          <td>{r.phase}</td><td>{o.shipped>END?'Còn mở':clock(o.shipped,true)}</td><td>{min(r.lateSeconds)}</td>
          <td><IconButton icon={LocateFixed} label={'Xem mốc chốt xe của '+o.id} onClick={e=>{e.stopPropagation();open()}}/></td></tr>
      })}</tbody>
    </table></div>
    {pages>1&&<div className="pagination"><IconButton icon={ChevronLeft} label="Lùi một trang đơn trễ" disabled={!page} onClick={()=>setPage(page-1)}/>
      {page+1} / {pages}<IconButton icon={ChevronRight} label="Tiến một trang đơn trễ" disabled={page===pages-1} onClick={()=>setPage(page+1)}/></div>}
  </section>
}
