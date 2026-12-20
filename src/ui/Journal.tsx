import { useMemo, useState } from 'react'
import { ArrowDownAZ, ArrowUpZA, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, LocateFixed, Search } from 'lucide-react'
import { END, EVENTS, SOURCE, SOURCES, clock, type Shift } from '../core/model'
import { csv } from '../core/csv'
import { IconButton, download, fmt, type Inspect } from './common'

const pageSize=25
export function Journal({shift,t,inspect}:{shift:Shift;t:number;inspect:Inspect}) {
  const [source,setSource]=useState(''),[kind,setKind]=useState(''),[text,setText]=useState('')
  const [before,setBefore]=useState(false),[newest,setNewest]=useState(false)
  const [page,setPage]=useState(0)
  const end=before?t:END
  const rows=useMemo(()=>{
    const q=text.toLowerCase().trim()
    const data=shift.events.filter(e=>e.time<=end && (!source||source===SOURCE[e.kind]) && (!kind||e.kind===kind) &&
      (!q||[e.id,e.location,e.resource,EVENTS[e.kind],clock(e.time,true)].some(v=>v.toLowerCase().includes(q))))
    if(newest)data.reverse()
    return data
  },[source,kind,text,end,shift,newest])
  const maxPage=Math.max(0,Math.ceil(rows.length/pageSize)-1)
  const at=Math.min(page,maxPage)
  const save=()=>download('khotwin-su-kien-da-loc.csv',csv(['event_id','time','source','event','ref','resource','location','units'],
    rows.map(e=>[e.id,clock(e.time,true),SOURCE[e.kind],e.kind,e.ref,e.resource,e.location,e.units])))
  const prev=()=>setPage(at-1),next=()=>setPage(at+1)
  return <div className="page-body journal">
    <div className="page-head"><div><span className="eyebrow">OMS · WMS · YMS · TMS</span><h1>Nhật ký sự kiện</h1></div>
      <button className="secondary" disabled={!rows.length} onClick={save}><Download size={16}/>Xuất phần đã lọc</button></div>
    <div className="card journal-card">
      <div className="filters">
        <label className="input-field grow"><Search size={16}/><input type="search" aria-label="Tìm sự kiện" value={text} placeholder="Mã đơn, xe, nhân viên, vị trí…" onChange={e=>{setText(e.target.value);setPage(0)}}/></label>
        <label className="select-box"><select aria-label="Nguồn sự kiện" value={source} onChange={e=>{setSource(e.target.value);setKind('');setPage(0)}}>
          <option value="">Mọi nguồn</option>{SOURCES.map(s=><option key={s}>{s}</option>)}</select><ChevronDown size={14}/></label>
        <label className="select-box"><select aria-label="Loại sự kiện" value={kind} onChange={e=>{setKind(e.target.value);setPage(0)}}>
          <option value="">Mọi sự kiện</option>{Object.entries(EVENTS).filter(([id])=>!source||SOURCE[id as keyof typeof SOURCE]===source).map(([k,v])=><option value={k} key={k}>{v}</option>)}
        </select><ChevronDown size={14}/></label>
        <label className="check"><input type="checkbox" checked={before} onChange={e=>{setBefore(e.target.checked);setPage(0)}}/>Đến {clock(t,true)}</label>
      </div>
      <div className="journal-scroll table-wrap">
        <table><thead><tr><th><button onClick={()=>{setNewest(!newest);setPage(0)}}>Thời điểm {newest?<ArrowUpZA size={15}/>:<ArrowDownAZ size={15}/>}</button></th>
          <th>Nguồn</th><th>Sự kiện</th><th>Mã đơn / xe</th><th>Tài nguyên</th><th>Vị trí</th><th>Số lượng</th><th>Xem lại</th></tr></thead>
          <tbody>{rows.slice(at*pageSize,(at+1)*pageSize).map(e=>{
            const order=shift.orderById.has(e.ref)
            const view=!order?'yard':e.kind==='shipped'||e.kind==='ready'?'shipping':e.kind==='induct'||e.kind==='packing'||e.kind==='packed'?'pack':'storage'
            const open=()=>inspect(order?{kind:'order',id:e.ref}:{kind:'truck',id:e.ref},{time:e.time,view,replace:true})
            return <tr key={e.id} onClick={open}>
              <td><time>{clock(e.time,true)}</time></td><td><span className={'source src-'+SOURCE[e.kind]}>{SOURCE[e.kind]}</span></td>
              <td>{EVENTS[e.kind]}</td><td>{e.ref}</td><td>{e.resource}</td><td>{e.location}</td><td>{e.units||'—'}{e.kind==='receipt'?' pallet':''}</td>
              <td><IconButton icon={LocateFixed} label={'Xem lại '+e.id} onClick={ev=>{ev.stopPropagation();open()}}/></td>
            </tr>
          })}</tbody>
        </table>
        {!rows.length&&<p className="empty">Không có sự kiện khớp bộ lọc.</p>}
      </div>
      <div className="journal-footer">
        <span>{fmt(rows.length)} sự kiện</span>
        <div className="pagination">
          <IconButton label="Trang đầu" icon={ChevronsLeft} disabled={at===0} onClick={()=>setPage(0)}/>
          <IconButton label="Trang trước" icon={ChevronLeft} disabled={at===0} onClick={prev}/>
          <b>{at+1} / {maxPage+1}</b>
          <IconButton label="Trang sau" icon={ChevronRight} disabled={at>=maxPage} onClick={next}/>
          <IconButton label="Trang cuối" icon={ChevronsRight} disabled={at>=maxPage} onClick={()=>setPage(maxPage)}/>
        </div>
      </div>
    </div>
  </div>
}
