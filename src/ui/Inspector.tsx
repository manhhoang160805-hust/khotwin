import { useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Clock3, Crosshair, FileSearch, MapPin, Package, Search,
  TriangleAlert, Truck, X } from 'lucide-react'
import { END, EVENTS, MILESTONES, SERVICES, SERVICE_COLORS, ZONES, clock, doorName, inService, pad, pickerName,
  slotName, statusOf, tableName, staffing, zoneOf, type Layer, type Order, type Shift, type Truck as Vehicle, type View, type Zone } from '../core/model'
import { LANES, heat, waiting, waitTime, type Snapshot } from '../core/metrics'
import { Dot, IconButton, fmt, min, type Inspect, type Panel } from './common'
import { flow } from './Summary'

type Props = {
  panel:Panel;shift:Shift;t:number;s:Snapshot;inspect:Inspect;layer:Layer
  close:()=>void;back:()=>void;focus:(v:View)=>void;seek:(t:number)=>void;lab:()=>void;log:boolean
}
function Listing({orders,t,inspect,title='Đơn liên quan'}:{orders:Order[];t:number;inspect:Inspect;title?:string}) {
  const [query,setQuery]=useState(''), [start,setStart]=useState(0)
  const rows=orders.filter(o=>o.id.toLowerCase().includes(query.trim().toLowerCase()))
  const page=Math.min(start,Math.max(0,Math.ceil(rows.length/8)-1))
  return <section className="order-list">
    <div className="title-row"><h4>{title}</h4><span className="dim">{fmt(rows.length)}</span></div>
    {(orders.length>8||query)&&<label className="input-field"><Search size={15}/><input type="search" aria-label="Lọc đơn trong danh sách" placeholder="Lọc mã đơn…" value={query}
      onChange={e=>{setQuery(e.target.value);setStart(0)}}/></label>}
    {rows.slice(page*8,page*8+8).map(o=><button key={o.id} className="list-link" onClick={()=>inspect({kind:'order',id:o.id})}>
      <Dot color={SERVICE_COLORS[o.service]}/><b>{o.id}</b><span>{statusOf(o,t)}</span><ChevronRight size={13}/>
    </button>)}
    {!rows.length && <p className="muted">Chưa có đơn phù hợp.</p>}
    {rows.length>8 && <div className="pagination">
      <IconButton icon={ChevronLeft} label="Trang trước" disabled={!page} onClick={()=>setStart(page-1)}/>
      {page+1} / {Math.ceil(rows.length/8)}
      <IconButton icon={ChevronRight} label="Trang sau" disabled={page*8+8>=rows.length} onClick={()=>setStart(page+1)}/>
    </div>}
  </section>
}
function Fields({items}:{items:[string,ReactNode][]}) {
  return <dl className="fields">{items.map(([label,val])=><div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}</dl>
}
function VehicleDetails({v,t,seek,shift,inspect}:{v:Vehicle;t:number;seek:(t:number)=>void;shift:Shift;inspect:Inspect}) {
  return <>
    <Fields items={[
      ['Trạng thái',t<v.gate?'Chưa vào bãi':t<v.dock?'Đang vào cửa':t<v.leave?'Đang ở cửa':'Đã rời kho'],
      ['Cửa',doorName(v.door)],['Loại xe',v.door<3?'Xe nhập':'Xe xuất'],
      ...(v.door<3?[[ 'Đã nhận',v.receipt<=t?v.pallets+' pallet':'—']] as [string,string][]:[]),
    ]}/>
    <h4>Nhật ký xe cả ca</h4>
    {(['gate','dock','receipt','leave'] as const).map(k=>v[k]<=END&&
      <button key={k} className={'step-link'+(t>=v[k]?' done':'')} onClick={()=>seek(v[k])}><i/>{EVENTS[k]}<time>{clock(v[k],true)}</time></button>)}
    {v.door>=3 && <Listing t={t} inspect={inspect} title="Đơn đã xuất" orders={shift.orders.filter(o=>o.truck===v.id&&o.shipped<=t)}/>}
  </>
}
export function Inspector(props:Props) {
  const {shift,t,s,panel:p,inspect,close,back,focus,seek,lab,log}=props
  const past = shift.orders.filter(o=>o.at<=t)
  let name='',focusZone:View='overview',body:ReactNode,orders:Order[]|undefined
  let listTitle='Đơn liên quan'
  const vehicleList=(zone:Zone)=><div className="resource-list">{shift.trucks.filter(v=>v.gate<=t && t<v.leave &&
    (zone==='yard' || (zone==='receiving'?v.door<3:v.door>=3))).map(v=>
      <button key={v.id} onClick={()=>inspect({kind:'truck',id:v.id})}><Truck size={15}/> {v.id} · {doorName(v.door)}</button>)}</div>
  if (p.kind==='order') {
    const o=shift.orderById.get(p.id)!
    name=o.id
    focusZone=zoneOf(o,t)
    body=<><div className="detail-status"><Dot color={SERVICE_COLORS[o.service]}/>{o.service}<span>{statusOf(o,t)}</span></div>
      <Fields items={[
        ['Số sản phẩm',fmt(o.qty)],['Đợt lấy hàng',o.wave],
        ['Vị trí',<button onClick={()=>inspect({kind:'aisle',id:o.aisle})}>{slotName(o.aisle,o.bay)}</button>],
        ['Hạn xuất',clock(o.due,true)],
        ['Nhân viên',o.start<=t?<button onClick={()=>inspect({kind:'picker',id:o.picker})}>{pickerName(o.picker)}</button>:'—'],
        ['Bàn đóng gói',o.packing<=t?<button onClick={()=>inspect({kind:'table',id:o.table})}>{tableName(o.table)}</button>:'—'],
        ['Xe xuất',o.shipped<=t?<button onClick={()=>inspect({kind:'truck',id:o.truck})}>{o.truck}</button>:'—'],
        ['Chờ đóng gói',o.induct<=t?min(waitTime(o,t,'pack')):'—'],
      ]}/>
      {o.due<=t && o.shipped>o.due && <p className="callout warn"><TriangleAlert size={15}/> Quá hạn {min(Math.min(t,o.shipped)-o.due)}{t<o.shipped?' và chưa xuất.':'.'}</p>}
      <h4>Hành trình cả ca</h4><p className="muted small">Chọn một mốc để xem lại. Mốc mờ ở sau thời điểm đang xem.</p>
      <div className="steps">{MILESTONES.map(step=><button className={'step-link'+(o[step]<=t?' done':'')} key={step}
        disabled={o[step]>END} onClick={()=>{seek(o[step]);focus(zoneOf(o,o[step]))}}>
        <i/>{EVENTS[step]}<time>{clock(o[step],true)}</time></button>)}</div>
    </>
  } else if(p.kind==='truck') {
    name='Xe '+p.id;focusZone='yard'
    body=<VehicleDetails v={shift.truckById.get(p.id)!} {...{t,seek,shift,inspect}}/>
  } else if(p.kind==='picker'||p.kind==='table') {
    const isPick=p.kind==='picker'
    focusZone=isPick?'storage':'pack'
    name=(isPick?'Nhân viên '+pickerName(p.id):'Bàn '+tableName(p.id))
    const tasks=(isPick?shift.tasks:shift.batches)[p.id]
    const start=isPick?'start':'packing',done=isPick?'picked':'packed'
    const current=inService(tasks,t,start,done)
    const roster=staffing(shift,t)
    const present=p.id<(isPick?roster.pickers:roster.tables)
    orders=tasks.filter(o=>o[start]<=t).reverse()
    const finished=orders.filter(o=>o[done]<=t)
    body=<><Fields items={[
      ['Trạng thái',current?(isPick?'Đang lấy hàng':'Đang đóng gói'):shift.logged?'Không có tác vụ ghi nhận':
        present?'Đang rảnh':isPick?'Đã rời khâu lấy':'Chưa mở bàn'],
      ['Nhiệm vụ hiện tại',current?<button onClick={()=>inspect({kind:'order',id:current.id})}>{current.id}</button>:'—'],
      ['Đơn hoàn tất',fmt(finished.length)],['Sản phẩm',fmt(finished.reduce((a,b)=>a+b.qty,0))],
      ['Thời gian bận',min(orders.reduce((a,o)=>a+Math.min(o[done],t)-o[start],0))],
    ]}/>{isPick&&<p className="muted small">Vị trí được nội suy giữa các mốc nhận việc, quét và trả hàng.</p>}</>
  } else if(p.kind==='aisle') {
    name='Lối A'+pad(p.id+1);focusZone='storage'
    orders=past.filter(o=>o.aisle===p.id).reverse()
    const layer=props.layer==='none'?'pick':props.layer
    const cells=heat(shift,t,layer).cells.filter(c=>c.aisle===p.id)
    body=<><Fields items={[
      ['Lượt quét',fmt(orders.filter(o=>o.scan<=t).length)],
      ['Đơn chờ lấy',fmt(orders.filter(o=>o.start>t).length)],
      ['Tổng thời gian chờ',min(orders.reduce((a,o)=>a+waitTime(o,t,'pick'),0))],
    ]}/><h4>{layer==='pick'?'Quét theo vị trí':layer==='traffic'?'Lượt đi qua ước tính':'Phút chờ lấy / đơn'}</h4>
      <div className="slot-list">{cells.map(c=><div key={c.bay}><span>{slotName(p.id,c.bay)}</span>
        <b>{layer==='wait'&&!c.arrivals?'—':fmt(c.value,layer==='wait'?1:0)}</b></div>)}</div></>
  } else if (p.kind==='zone') {
    name=ZONES[p.id];focusZone=p.id
    if(p.id==='yard'||p.id==='receiving'){
      const inbound=p.id==='receiving'
      body=<><Fields items={[
        ['Xe tại '+(inbound?'khu nhận':'kho'),shift.trucks.filter(v=>v.gate<=t&&v.leave>t&&(!inbound||v.door<3)).length],
        ['Pallet đã nhận',fmt(s.receipts)],
        ['Chuyến đã rời',shift.trucks.filter(v=>v.leave<=t && (!inbound||v.door<3)).length],
      ]}/><h4>Xe hiện có</h4>{vehicleList(p.id)}
        <p className="muted">Luồng nhận pallet được theo dõi riêng. Các đơn xuất giả định đủ tồn kho.</p></>
    } else {
      const pick=p.id==='storage', pack=p.id==='pack',ship=p.id==='shipping'
      const lane=pick?'pick':pack?'pack':'ship'
      orders=past.filter(o=>waiting(o,t,lane))
      listTitle=LANES[lane].label
      body=<><Fields items={[
        ['Đơn đang chờ',s[lane]],['Đã hoàn tất',fmt(pick?s.picked:pack?s.packed:s.shipped)],
        ['Sản phẩm',fmt(pick?s.pickedUnits:pack?s.units:s.shippedUnits)],
        ['Chờ lâu nhất',orders.length?min(Math.max(...orders.map(o=>waitTime(o,t,lane)))):'—'],
      ]}/>
        <h4>{pick?'Nhân viên':pack?'Bàn đóng gói':'Xe tại khu xuất'}</h4>
        {ship?vehicleList(p.id):<div className="resource-list">
          {(pick?shift.tasks.slice(0,staffing(shift,t).pickers):shift.batches.slice(0,staffing(shift,t).tables)).map((tasks,i)=>{
            const on=inService(tasks,t,pick?'start':'packing',pick?'picked':'packed')
            if(shift.logged&&!tasks.some(o=>(pick?o.start:o.packing)<=t))return null
            return <button key={i} onClick={()=>inspect(pick?{kind:'picker',id:i}:{kind:'table',id:i})}>
              <Dot color={on?'var(--teal)':'var(--dim)'}/>{pick?pickerName(i):tableName(i)}</button>
          })}</div>}
        {!ship&&<p className="muted small">Chấm xanh biểu thị đang làm việc.</p>}</>
    }
  } else if (p.kind==='lane') {
    name=LANES[p.id].label;focusZone=LANES[p.id].zone
    orders=past.filter(o=>waiting(o,t,p.id)).sort((a,b)=>waitTime(b,t,p.id)-waitTime(a,t,p.id))
    listTitle='Theo thời gian chờ giảm dần'
    body=<><Fields items={[
      ['Đang chờ',fmt(orders.length)+' đơn'],
      ['Lâu nhất',orders.length?min(waitTime(orders[0],t,p.id)):'—'],
      ['Đã đến hạn',orders.filter(o=>o.due<=t).length+' đơn'],
      ...SERVICES.map(g=>[g,orders!.filter(o=>o.service===g).length] as [string,number]),
    ]}/>
    {!log && <button className="secondary full" onClick={lab}>Thử thay đổi nguồn lực <ArrowRight size={15}/></button>}</>
  } else if(p.kind==='service') {
    name=p.id+' · '+p.wave
    orders=past.filter(o=>o.service===p.id&&o.wave===p.wave)
    focusZone='storage'
    body=<Fields items={[
      ['Phát hành',orders.length],['Đã lấy',orders.filter(o=>o.picked<=t).length],
      ['Đã đóng gói',orders.filter(o=>o.packed<=t).length],['Đã xuất',orders.filter(o=>o.shipped<=t).length],
    ]}/>
  } else if(p.kind==='late'){
    name='Trễ hạn'+(p.id==='all'?'':' · '+p.id)
    orders=past.filter(o=>o.due<=t&&o.shipped>o.due&&(p.id==='all'||o.service===p.id))
    body=<p className="muted">Gồm đơn đã xuất trễ và đơn đến hạn vẫn chưa xuất tại {clock(t,true)}.</p>
  } else {
    name=flow[p.id].name
    orders=past.filter(o=>o[p.id]<=t).sort((a,b)=>b[p.id]-a[p.id])
    focusZone=p.id==='shipped'?'shipping':p.id==='packed'?'pack':'storage'
    body=<Fields items={[[name,fmt(orders.length)+' đơn'],['Sản phẩm',fmt(orders.reduce((a,o)=>a+o.qty,0))]]}/>
  }
  return <aside className="sidebar inspector" aria-label="Chi tiết">
    <div className="inspector-head">
      <div className="title-row"><button onClick={back}><ArrowLeft size={15}/>Quay lại</button><IconButton icon={X} label="Đóng chi tiết" onClick={close}/></div>
      <div className="title-row"><h2>{p.kind==='order'?<Package/>:p.kind==='zone'?<MapPin/>:<FileSearch/>}{name}</h2>
        <IconButton icon={Crosshair} label="Đưa đến khu vực" onClick={()=>focus(focusZone)}/></div>
      <div className="subheading"><Clock3 size={13}/>{clock(t,true)} · {focusZone==='overview'?'Toàn kho':ZONES[focusZone]}</div>
    </div>
    <div className="inspector-content">{body}{orders&&<Listing orders={orders} title={listTitle} {...{t,inspect}}/>}</div>
  </aside>
}
