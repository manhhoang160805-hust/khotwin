import { useMemo, useState } from 'react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Download, Play } from 'lucide-react'
import { END, POLICIES, clock, parseShiftClock, statusOf, type Shift } from '../core/model'
import { decisionsCsv, lockedLate, resume, trialCsv, trialShift, type Trial } from '../core/decision'
import { Modal, download, fmt, min, pct } from './common'

type Props = {
  base:Shift; current:Shift; time:number; peak:{time:number;peak:number}
  apply:(s:Shift,time?:number,orderId?:string)=>void; close:()=>void
}
type Impact = 'rescued'|'newLate'|'locked'|'all'
const rowsPerPage=6
const nameOf=(r:Trial)=>(r.decision.handover===null?'9 + 4':'8 + 5')+' · '+r.decision.policy.toUpperCase()
const showTime=(t:number)=>t<=END?clock(t,true):'—'

function Affected({base,trial,locked,view}:{
  base:Shift;trial:Trial;locked:ReturnType<typeof lockedLate>;view:(id:string)=>void
}) {
  const [kind,setKind]=useState<Impact>(trial.rescued.length?'rescued':trial.newLate.length?'newLate':locked.length?'locked':'all')
  const [query,setQuery]=useState('')
  const [page,setPage]=useState(0)
  const branches=useMemo(()=>new Map(trial.orders.map(o=>[o.id,o])),[trial])
  const groups={rescued:trial.rescued,newLate:trial.newLate,locked,all:trial.orders}
  const names:Record<Impact,string>={rescued:'Tránh trễ',newLate:'Trễ mới',locked:'Đã hết chuyến kịp hạn',all:'Tất cả'}
  const list=groups[kind].filter(o=>o.id.toLowerCase().includes(query.trim().toLowerCase()))
  const pages=Math.ceil(list.length/rowsPerPage)
  return <div className="decision-details">
    <div className="decision-filter">
      <label className="select-box"><select aria-label="Nhóm đơn bị ảnh hưởng" value={kind} onChange={e=>{setKind(e.target.value as Impact);setPage(0)}}>
        {(Object.keys(groups) as Impact[]).map(k=><option key={k} value={k}>{names[k]} · {fmt(groups[k].length)}</option>)}
      </select><ChevronDown size={14}/></label>
      <label className="input-field"><input aria-label="Tìm mã trong nhóm" placeholder="Tìm mã trong nhóm" value={query} onChange={e=>{setPage(0);setQuery(e.target.value)}}/></label>
      <div className="pagination"><button aria-label="Trang trước" disabled={!page} onClick={()=>setPage(page-1)}><ChevronLeft size={15}/></button>
        {pages?page+1:0} / {pages}<button aria-label="Trang tiếp" disabled={page+1>=pages} onClick={()=>setPage(page+1)}><ChevronRight size={15}/></button>
      </div>
    </div>
    {!list.length?<p className="empty">Không có đơn phù hợp trong nhóm này.</p>:<div className="table-wrap">
      <table><thead><tr><th>Đơn</th><th>Khi quyết định</th><th>Hạn xuất</th><th>Xe rời · A</th><th>Xe rời · Thử</th><th>Chi tiết</th></tr></thead>
        <tbody>{list.slice(page*rowsPerPage,(page+1)*rowsPerPage).map(item=>{
          const a=base.orderById.get(item.id)!,b=branches.get(item.id)!
          return <tr key={a.id} onClick={()=>view(a.id)}>
            <td><button className="text-link" onClick={event=>{event.stopPropagation();view(a.id)}}>{a.id}</button></td>
            <td>{statusOf(a,trial.decision.time)}</td><td>{clock(a.due,true)}</td><td>{showTime(a.shipped)}</td>
            <td className={b.shipped<a.shipped?'green':b.shipped>a.shipped?'warn-text':''}>{showTime(b.shipped)}</td>
            <td><ChevronRight size={15}/></td>
          </tr>
        })}</tbody>
      </table></div>}
    <p className="muted">Bấm mã đơn để xem hành trình thử trên mô hình. Dấu gạch ngang biểu thị chưa xuất trong ca.</p>
  </div>
}

export function DecisionLab({base,current,time,peak,apply,close}:Props){
  const previous=current.transition
  const [stamp,setStamp]=useState(clock(previous?.time??time,true))
  const [handover,setHandover]=useState(previous?.handover??600)
  const [selected,setSelected]=useState(previous?POLICIES.indexOf(current.config.policy)+(previous.handover===null?0:3):5)
  const when=parseShiftClock(stamp)
  const trials=useMemo(()=>{
    if(when===null)return null
    const locked=lockedLate(base,when)
    const results=[null,handover].flatMap(duration=>POLICIES.map(policy=>resume(base,{time:when,policy,handover:duration})))
    return {locked,results}
  },[base,when,handover])
  const active=trials?.results[selected]
  const view=(id?:string)=>{
    if(active)apply(selected===0?base:trialShift(base,active),active.decision.time,id)
  }
  return <Modal wide title="Thử điều chuyển giữa ca" icon={Clock3} close={close}>
    <div className="decision">
      <p className="muted">Giữ nguyên ca A đến hết giây đã chọn, kể cả việc đang làm và xe đã chốt nhận. Sau đó thử 6 cách xử lý cùng bộ đơn. Đây là mô phỏng có sẵn nhu cầu cả ca.</p>
      <div className="decision-options">
        <label>Giờ quyết định<span className="input-field"><Clock3 size={15}/>
          <input data-first aria-label="Giờ quyết định" onFocus={e=>e.currentTarget.select()} value={stamp}
            onChange={e=>setStamp(e.target.value.trim())} maxLength={8} placeholder="HH:MM:SS" autoComplete="off" aria-invalid={when===null}/></span></label>
        <label>Bàn giao<span className="select-box"><select aria-label="Thời gian bàn giao" value={handover} onChange={e=>setHandover(+e.target.value)}>
          {[0,5,10,15,20,30,45,60].map(d=><option value={d*60} key={d}>{d} phút</option>)}</select>
          <ChevronDown size={14}/></span></label>
        <div className="row wrap"><button className="secondary" onClick={()=>setStamp(clock(time,true))}>Theo đồng hồ</button>
          <button className="secondary" disabled={!peak.peak} onClick={()=>setStamp(clock(peak.time,true))}>Đỉnh chờ gói</button></div>
      </div>
      {!trials||!active?<p className="warn-text" role="alert">Nhập giờ từ 06:00 đến 18:00 theo dạng HH:MM hoặc HH:MM:SS.</p>:<>
        <div className="decision-status">
          <div><span>Đã hết chuyến kịp hạn</span><b>{fmt(trials.locked.length)} đơn</b></div>
          <div><span>NV-09 có thể rời khâu lấy</span><b>{showTime(trials.results[5].available)}</b></div>
          <div><span>Bàn 5 nếu chuyển người</span><b>{trials.results[5].deskFrom<=END?showTime(trials.results[5].deskFrom):'Hết ca'}</b></div>
        </div>
        <p className="muted">Chỉ đếm đơn đã phát hành không còn chuyến kịp hạn, kể cả đơn đã xuất trễ. NV-09 làm xong lượt lấy mới bàn giao. Quy tắc xếp hàng mới áp dụng từ giây tiếp theo.</p>
        <div className="table-wrap decision-table">
          <table><thead><tr><th>Lấy + gói · Quy tắc</th><th>Trễ</th><th>Tránh trễ</th><th>Trễ mới</th><th>Còn mở</th><th>P95 chờ lấy</th><th>P95 xử lý</th></tr></thead>
            <tbody>{trials.results.map((r,i)=><tr key={i} className={selected===i?'current':''} onClick={()=>setSelected(i)}>
              <td><button aria-pressed={selected===i} onClick={e=>{e.stopPropagation();setSelected(i)}}>
                <span>{selected===i&&<Check size={12}/>}</span>{nameOf(r)}{!i&&' (A)'}</button></td>
              <td>{fmt(r.late)}</td><td className={r.rescued.length?'green':''}>{fmt(r.rescued.length)}</td>
              <td className={r.newLate.length?'warn-text':''}>{fmt(r.newLate.length)}</td><td>{fmt(r.open)}</td>
              <td>{min(r.pick95)}</td><td>{min(r.lead95)}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="title-row wrap decision-tools">
          <div><strong>{nameOf(active)}</strong><p className="muted">{active.due?pct(active.rate,2)+' đúng hạn trên '+fmt(active.due)+' đơn':'Chưa có đơn đến hạn'} · P95 chờ gói {min(active.pack95)}</p></div>
          <div className="row wrap">
            <button className="text-link" onClick={()=>download('khotwin-giua-ca.csv',
              decisionsCsv(trials.results.map(trial=>({trial,locked:trials.locked.length}))))}><Download size={14}/>6 phương án</button>
            <button className="text-link" onClick={()=>download('khotwin-tung-don.csv',trialCsv(base,active))}><Download size={14}/>Từng đơn</button>
            <button className="primary" onClick={()=>view()}><Play size={14}/>Xem trên 3D</button>
          </div>
        </div>
        <details className="decision-orders">
          <summary>Đối chiếu từng đơn với ca A</summary>
          <Affected key={selected+'-'+when+'-'+handover} base={base} trial={active} locked={trials.locked} view={view}/>
        </details>
        <p className="muted">“Tránh trễ” đếm đơn trễ ở A và kịp ở phương án thử. “Trễ mới” là chiều ngược lại. P95 xử lý chỉ tính đơn đã xuất. Mọi phương án giữ 13 người và 68 đơn mỗi xe.</p>
      </>}
    </div>
  </Modal>
}
