import { useId, useMemo, useState } from 'react'
import { ChevronRight, CircleHelp, Clock, FlaskConical, LocateFixed, MousePointerClick, TriangleAlert, Users } from 'lucide-react'
import { END, SERVICE_COLORS, clock, clamp, pad, type Shift } from '../core/model'
import { LANES, laneIds, metrics, type Lane, type Metrics } from '../core/metrics'
import { Dot, IconButton, describe, fmt, min, pct, type Dataset, type Inspect } from './common'
import { Cutoff } from './Cutoff'

const colors={pick:'var(--blue)',pack:'var(--amber)',ship:'var(--teal)'}
type Props={shift:Shift;dataset:Dataset;inspect:Inspect;lab:()=>void;info:()=>void}
export function QueueChart({m,inspect}:{m:Metrics;inspect:Inspect}) {
  const uid=useId()
  const [hover,setHover]=useState<number|null>(null)
  const [hide,setHide]=useState<Lane[]>([])
  const max= Math.max(20,Math.ceil(Math.max(...laneIds.map(k=>hide.includes(k)?0:m.queues[k].peak))/20)*20)
  const lines=useMemo(()=>laneIds.map(id=>{
    const steps=m.queues[id].changes.map(({t,n})=>'H'+(t*1000/END).toFixed(2)+'V'+(200-200*n/max).toFixed(2)).join('')
    return {id,d:'M0,200'+steps+'H1000'}
  }),[m,max])
  const counts=laneIds.filter(id=>!hide.includes(id)).map(id=>({id,n:hover===null?0:m.queues[id].changes.findLast(v=>v.t<=hover)?.n??0}))
  return <div className="chart-section">
    <div className="legend-row">{laneIds.map(id=><button key={id} className={hide.includes(id)?'inactive':''}
      aria-pressed={!hide.includes(id)} onClick={()=>setHide(h=>h.includes(id)?h.filter(k=>k!==id):h.length===2?[]:[...h,id])}>
      <Dot color={colors[id]}/>{LANES[id].label}</button>)}</div>
    <div className="trend">
      <div className="y-axis">{[4,3,2,1,0].map(v=><span key={v} style={{top:(4-v)*25+'%'}}>{fmt(max*v/4)}</span>)}</div>
      <div className="chart-inner" onPointerMove={e=>{
        const box=e.currentTarget.getBoundingClientRect()
        setHover(Math.round(clamp((e.clientX-box.left)/box.width,0,1)*END))
      }} onPointerLeave={()=>setHover(null)} onClick={()=>{
        if(hover===null)return
        const lane=counts.reduce((a,b)=>a.n>=b.n?a:b)
        inspect({kind:'lane',id:lane.id},{time:hover,view:LANES[lane.id].zone,replace:true})
      }}>
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-label="Số đơn chờ tại từng thời điểm, từ 06 giờ đến 18 giờ">
          <defs>{lines.map(({id})=><linearGradient key={id} id={uid+id} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={colors[id]} stopOpacity=".18"/><stop offset="1" stopColor={colors[id]} stopOpacity="0"/></linearGradient>)}</defs>
          {[0,50,100,150,200].map(y=><line key={y} x1="0" y1={y} x2="1000" y2={y} stroke="var(--line)" strokeDasharray="5 4"/>)}
          {lines.filter(l=>!hide.includes(l.id)).map(({id,d})=><g key={id}>
            <path d={d+'V200Z'} fill={'url(#'+uid+id+')'}/>
            <path d={d} fill="none" stroke={colors[id]} vectorEffect="non-scaling-stroke" strokeWidth="1.65"/></g>)}
        </svg>
        {hover!==null&&<><div className="vertical" style={{left:hover*100/END+'%'}}/>
          <div className="chart-tip" style={{left:clamp(hover*100/END,18,82)+'%'}}><b>{clock(hover,true)}</b>
            {counts.map(({id,n})=><div key={id}><Dot color={colors[id]}/>{LANES[id].label}<b>{n}</b></div>)}</div></>}
      </div>
      <div className="ticks">{Array.from({length:13},(_,i)=><span key={i} style={{left:i/12*100+'%'}}>{pad(i+6)}:00</span>)}</div>
    </div>
  </div>
}
export function Analysis({shift,dataset,inspect,lab,info}:Props) {
  const m=useMemo(()=>metrics(shift),[shift])
  const {s,queues}=m
  const rank=laneIds.slice().sort((a,b)=>queues[b].total-queues[a].total)
  const high=rank[0], log=dataset.mode==='log'
  return <div className="page-body">
    <div className="page-head"><div><span className="eyebrow">06:00 – 18:00 · {describe(shift,dataset)}</span>
      <h1>Phân tích ca<IconButton icon={CircleHelp} label="Giải thích chỉ số" onClick={info}/></h1></div>
      <button className="primary" onClick={lab}><FlaskConical/>{log?'Đối chiếu mô hình':'Thử kịch bản'}</button></div>
    <div className="figures">
      <div><span>Đã xuất kho</span><b>{fmt(s.shipped)}<em> / {fmt(s.at)} đơn</em></b><small>{fmt(s.shippedUnits)} sản phẩm đã xuất</small></div>
      <div><span>Xuất đúng hạn</span><b className="green">{pct(s.sla.rate,2)}</b><small>{fmt(s.sla.met)} / {fmt(s.sla.due)} đơn đến hạn</small></div>
      <button onClick={()=>inspect({kind:'late',id:'all'},{time:END,replace:true})}><span>Đơn trễ hạn <ChevronRight size={14}/></span>
        <b className={s.sla.late?'warn-text':''}>{fmt(s.sla.late)}</b><small>Trong đó {fmt(s.sla.openLate)} đơn chưa xuất</small></button>
      <div><span>Thời gian xử lý P95</span><b>{min(m.lead95)}</b><small>Từ phát hành đến xuất, chỉ đơn đã xuất</small></div>
    </div>
    <div className="analysis-grid">
      <section className="card"><div className="title-row"><h2>Hàng chờ theo thời gian</h2><span className="dim small">Đơn</span></div>
        <QueueChart m={m} inspect={inspect}/><p className="muted small row"><MousePointerClick size={15}/>Chọn một điểm trên đồ thị để xem lại trong kho.</p></section>
      <section className="card"><h2><LocateFixed/>Đỉnh hàng chờ</h2><p className="muted">Xếp theo tổng thời gian chờ trong ca.</p>
        <div className="peaks">{rank.map(id=>{
          const q=queues[id]
          return <button key={id} disabled={!q.peak} onClick={()=>inspect({kind:'lane',id},{time:q.time,view:LANES[id].zone,replace:true})}>
            <span className="grow"><b><Dot color={colors[id]}/>{LANES[id].label}</b><small>Đỉnh {fmt(q.peak)} đơn · P95 {min(q.p95)}</small></span>
            <time>{q.peak?clock(q.time,true):'—'}</time><ChevronRight size={15}/></button>
        })}</div>
        {queues[high].total>0&&<p className="callout warn"><TriangleAlert size={16}/><span>{LANES[high].label} chiếm {pct(100*queues[high].total/rank.reduce((sum,id)=>sum+queues[id].total,0))} tổng thời gian chờ ở ba khâu.</span></p>}</section>
      <section className="card"><div className="title-row"><h2>Đúng hạn theo dịch vụ</h2><span className="small dim">Đơn đến hạn trong ca</span></div>
        <div className="table-wrap"><table><thead><tr><th>Dịch vụ</th><th>Đến hạn</th><th>Đúng hạn</th><th>Trễ</th><th>Tỷ lệ đúng hạn</th></tr></thead>
          <tbody>{m.services.map(g=><tr key={g.service}><td><Dot color={SERVICE_COLORS[g.service]}/>{g.service}</td><td>{fmt(g.due)}</td><td>{fmt(g.met)}</td>
            <td><button className="text-link" disabled={!g.late} onClick={()=>inspect({kind:'late',id:g.service},{time:END,replace:true})}>{fmt(g.late)}</button></td><td>{pct(g.rate,2)}</td></tr>)}</tbody>
        </table></div><p className="muted small">{fmt(s.at-s.sla.due)} đơn có hạn sau 18 giờ được loại khỏi mẫu số.</p></section>
      <section className="card"><h2><Users/>Nguồn lực và thời gian</h2>
        <dl className="fields">{!log&&<><div><dt>Thời gian bận của người lấy</dt><dd>{pct(m.pickUsage)}</dd></div>
          <div><dt>Thời gian bận của bàn gói</dt><dd>{pct(m.packingUsage)}</dd></div></>}
          <div><dt>Di chuyển khi lấy hàng</dt><dd>{pct(s.travel)}</dd></div>
          <div><dt>Pallet đã nhận</dt><dd>{fmt(s.receipts)}</dd></div></dl>
        <p className="muted small row"><Clock size={15}/>Thời gian chờ của đơn còn mở chỉ tính đến 18 giờ.</p></section>
      {!log&&<Cutoff shift={shift} inspect={inspect}/>}
    </div>
  </div>
}
