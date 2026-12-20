import { useMemo, useState } from 'react'
import { Activity, ChevronDown, ChevronRight, CircleAlert, ClipboardList, Hand, Info, PackageCheck,
  PackageSearch, Truck, TruckElectric, UserRound, type LucideIcon } from 'lucide-react'
import { SERVICES, SERVICE_COLORS, type Shift } from '../core/model'
import { LANES, laneIds, spark, type Snapshot } from '../core/metrics'
import { Bar, Dot, IconButton, Spark, fmt, pct, type Flow, type Inspect } from './common'

export const flow: Record<Flow,{name:string;icon:LucideIcon}> = {
  at:{name:'Đã phát hành',icon:ClipboardList},picked:{name:'Đã lấy hàng',icon:Hand},
  packed:{name:'Đã đóng gói',icon:PackageCheck},shipped:{name:'Đã xuất kho',icon:Truck},
}
type Props={shift:Shift;t:number;s:Snapshot;inspect:Inspect;info:()=>void;analysis:()=>void}
export function Summary({shift,t,s,inspect,info,analysis}:Props) {
  const [manual,setManual]=useState('')
  const waves=useMemo(()=>[...new Set(shift.orders.filter(o=>o.at<=t).map(o=>o.wave))],[shift,t])
  const wave=waves.includes(manual)?manual:s.wave
  const group = shift.orders.filter(o=>o.at<=t && o.wave===wave)
  const lane=laneIds.reduce((a,b)=>s[a]>=s[b]?a:b)
  const label=LANES[lane].label.toLocaleLowerCase('vi')
  const spark1=spark(shift.orders,t,false),spark2=spark(shift.orders,t,true)
  return <aside className="sidebar summary" aria-label="Tổng quan ca">
    <section className="summary-block stats">
      <div className="title-row"><h2><Activity/>Tổng quan ca</h2><IconButton icon={Info} label="Cách tính các chỉ số" size={16} onClick={info}/></div>
      <div className="stats-grid">
        <div title="Số sản phẩm đã đóng gói từ 06:00. Đường biểu diễn hai giờ gần nhất."><span>Sản phẩm đã gói</span>
          <strong>{fmt(s.units)}</strong><Spark values={spark1} color="var(--teal)"/></div>
        <div title="Số sản phẩm đóng gói mỗi giờ trong tối đa 60 phút qua. Đường biểu diễn hai giờ gần nhất.">
          <span>Năng suất <small>UPH</small></span><strong>{fmt(s.uph)}</strong><Spark values={spark2} color="var(--blue)"/></div>
      </div>
      <div className="labor">
        <div className="split"><i style={{width:(s.travel??0)+'%'}}/>{s.travel!=null&&<b/>}</div>
        <div className="labor-labels"><span><Dot color="var(--blue)"/>Di chuyển <b>{pct(s.travel,0)}</b></span>
          <span><Dot color="var(--teal)"/>Thao tác <b>{pct(s.travel==null?null:100-s.travel,0)}</b></span></div>
      </div>
    </section>
    <section className="summary-block order-flow">
      <div className="title-row"><h3>Luồng đơn hàng</h3><span className="dim small">Đơn</span></div>
      <div className="flow-list">
      {(Object.keys(flow) as Flow[]).map((id)=>{
        const {name,icon:Icon}=flow[id]
        return <button className="flow-row" key={id} onClick={()=>inspect({kind:'flow',id})}>
          <Icon size={15}/><span>{name}</span><Bar color="var(--blue)" value={s[id]} total={s.at}/><b>{fmt(s[id])}</b>
        </button>
      })}</div>
    </section>
    <section className="summary-block waves">
      <div className="title-row"><h3>Tiến độ lấy hàng</h3><label className="wave-picker">
        {wave || 'Chưa có đợt'}<ChevronDown size={13}/>
        <select aria-label="Đợt lấy hàng" value={manual&&waves.includes(manual)?manual:''} onChange={e=>setManual(e.target.value)}>
          <option value="">Đợt mới nhất</option>{waves.map(id=><option value={id} key={id}>{id}</option>)}
        </select></label></div>
      <div className="wave-list">
        {SERVICES.map(id=>{
          const batch=group.filter(o=>o.service===id)
          const n=batch.filter(o=>o.picked<=t).length
          const color=SERVICE_COLORS[id]
          return <button className="wave-row" key={id} onClick={()=>inspect({kind:'service',id,wave})} disabled={!batch.length}>
            <span><Dot color={color}/>{id}</span><Bar value={n} total={batch.length} color={color}/>
            <span className="ratio"><b>{n}</b><em>/</em>{batch.length}</span>
          </button>
        })}
      </div>
    </section>
    <section className="summary-block activity-block">
      <div className="title-row"><h3>Nguồn lực</h3><span className="small dim">Đang hoạt động</span></div>
      <div className="resources">
        <button onClick={()=>inspect({kind:'zone',id:'storage'})}><UserRound/>{s.activePick} lấy hàng</button>
        <button onClick={()=>inspect({kind:'zone',id:'pack'})}><PackageSearch/>{s.activePack} bàn</button>
        <button onClick={()=>inspect({kind:'zone',id:'yard'})}><TruckElectric/>{s.onSite} xe</button>
      </div>
    </section>
    <div className="notice-area">
      {s[lane]>0?<button className={'notice'+(s[lane]<50?' neutral':'')} onClick={()=>inspect({kind:'lane',id:lane})}>
        <CircleAlert size={18}/><span><b>{fmt(s[lane])} đơn {label}</b><small>Hàng chờ dài nhất hiện tại</small></span><ChevronRight size={16}/></button>:
        <button className="notice neutral" onClick={analysis}><Activity size={18}/><span><b>Không có đơn chờ</b><small>Xem phân tích cả ca</small></span><ChevronRight size={16}/></button>}
    </div>
  </aside>
}
