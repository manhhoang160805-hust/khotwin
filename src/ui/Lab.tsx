import { useMemo, useState } from 'react'
import { ArrowRight, Check, ChevronDown, Clock3, Download, FlaskConical, Gauge, Info, Play, RotateCcw, ScanSearch } from 'lucide-react'
import { DecisionLab } from './DecisionLab'
import { Allocation } from './Allocation'
import { TraceCheck } from './TraceCheck'
import { Stress } from './Stress'
import { BASE, SERVICE_COLORS, POLICIES, POLICY_LABEL, type Config, type Shift } from '../core/model'
import { metrics } from '../core/metrics'
import { simulate } from '../core/simulate'
import { PLANS, comparisonCsv, planIds, planLabel, sameConfig, type Plan } from '../core/experiments'
import { Dot, download, fmt, pct, describe, type Dataset, type Inspect } from './common'

type Props={dataset:Dataset;current:Shift;time:number;apply:(s:Shift,t?:number,id?:string)=>void;openData:()=>void;inspect:Inspect}
type Row=[string,number|null,number|null,string,number,boolean]
function Control({title,n,min,max,unit,update}:{title:string;n:number;min:number;max:number;unit:string;update:(x:number)=>void}){
  return <label className="range-block">
    <span className="title-row">{title}<b>{n} {unit}</b></span>
    <input type="range" aria-label={title} value={n} min={min} max={max}
      style={{background:'linear-gradient(90deg,var(--amber) '+(n-min)*100/(max-min)+'%,var(--track) 0%)'}}
      onChange={e=>update(e.currentTarget.valueAsNumber)}/>
    <span className="title-row ends"><small>{min}</small><small>{max}</small></span>
  </label>
}
function num(n:number|null,unit:string,p:number) {
  if (n===null)return '—'
  return fmt(n,p)+(unit==='%'?'%':unit?' '+unit:'')
}
function Comparison({row:[label,a,b,unit,places,high]}:{row:Row}) {
  const d=a===null||b===null?null:Number((b-a).toFixed(places))
  return <tr><td>{label}</td><td>{num(a,unit,places)}</td><td>{num(b,unit,places)}</td>
    <td className={d===null||d===0?'dim':d>0===high?'green':'warn-text'}>{d===0?'0':(d!=null && d>0?'+':'')+num(d,unit==='%'?'điểm %':unit,places)}</td></tr>
}
const mins=(v:number|null)=>v===null?null:v/60
export function Lab(props:Props){
  return props.dataset.mode==='log'?<TraceCheck log={props.current} openData={props.openData} inspect={props.inspect}/>:<SimulationLab {...props}/>
}
function SimulationLab({dataset,current,time,apply}:Props){
  const [alloc,setAlloc]=useState(false)
  const [stress,setStress]=useState(false)
  const [decision,setDecision]=useState(false)
  const [cfg,setCfg]=useState<Config>(sameConfig(current.config,BASE)?{...PLANS.balanced.cfg}:{...current.config})
  const base=dataset.original
  const candidate=useMemo(()=>simulate(dataset.demand,cfg),[dataset,cfg])
  const a=useMemo(()=>metrics(base),[base]),b=useMemo(()=>metrics(candidate),[candidate])
  const plan = planIds.find(id=>sameConfig(cfg,PLANS[id].cfg))
  const rows:Row[]=[
    ['Tỷ lệ xuất đúng hạn',a.s.sla.rate,b.s.sla.rate,'%',2,true],
    ['Đơn trễ hạn',a.s.sla.late,b.s.sla.late,'',0,false],
    ['Đơn đã xuất',a.s.shipped,b.s.shipped,'',0,true],
    ['Đỉnh hàng chờ đóng gói',a.queues.pack.peak,b.queues.pack.peak,'đơn',0,false],
    ['Chờ lấy hàng P95',mins(a.queues.pick.p95),mins(b.queues.pick.p95),'phút',1,false],
    ['Chờ đóng gói P95',mins(a.queues.pack.p95),mins(b.queues.pack.p95),'phút',1,false],
    ['Chờ xuất P95',mins(a.queues.ship.p95),mins(b.queues.ship.p95),'phút',1,false],
    ['Xử lý P95 · đơn đã xuất',mins(a.lead95),mins(b.lead95),'phút',1,false],
    ['Công lấy và gói',a.hours,b.hours,'giờ',0,false],
  ]
  const delta=b.s.sla.late-a.s.sla.late
  return <div className="page-body">
    <div className="page-head"><div><span className="eyebrow">Cùng {fmt(a.s.at)} đơn · 06:00 – 18:00</span><h1>Thử kịch bản</h1></div>
      <div className="row wrap">
        <button className="secondary" onClick={()=>download('khotwin-so-sanh.csv',comparisonCsv([base,candidate]))}><Download size={16}/>Xuất so sánh</button>
        <button className="secondary" onClick={()=>setDecision(true)}><Clock3 size={16}/>Thử giữa ca</button>
        <button className="secondary" onClick={()=>setStress(true)}><Gauge size={16}/>Kiểm tra sức tải</button>
        <button className="primary" onClick={()=>setAlloc(true)}><ScanSearch/>Phân bổ 13 người</button>
      </div></div>
    {alloc&&<Allocation demand={dataset.demand} cfg={cfg} close={()=>setAlloc(false)} apply={next=>{setCfg(next);setAlloc(false)}}/>}
    {stress&&<Stress demand={dataset.demand} cfg={cfg} close={()=>setStress(false)}/>}
    {decision&&<DecisionLab base={base} current={current} time={time} peak={a.queues.pack} apply={apply} close={()=>setDecision(false)}/>}
    {current.transition&&<div className="callout decision-note"><Clock3 size={16}/><span>Mô hình đang xem thử nghiệm giữa ca · {describe(current,dataset)}. Bảng A/B bên dưới tính từ đầu ca.</span>
      <button className="text-link" onClick={()=>setDecision(true)}>Xem lại thử nghiệm</button></div>}
    <div className="lab-grid">
      <section className="card config">
        <div className="title-row"><h2><FlaskConical/>Phương án B</h2><button className="text-link" onClick={()=>setCfg({...BASE})}><RotateCcw size={13}/> Đặt lại</button></div>
        <label className="select-box"><select aria-label="Kịch bản mẫu" value={plan??''}
          onChange={e=>setCfg({...PLANS[e.target.value as Plan].cfg})}>
          <option value="" disabled>Tùy chỉnh</option>
          {planIds.map(id=><option key={id} value={id}>{PLANS[id].label}</option>)}</select><ChevronDown size={15}/></label>
        <Control title="Nhân viên lấy hàng" n={cfg.pickers} unit="người" min={1} max={14} update={x=>setCfg({...cfg,pickers:x})}/>
        <Control title="Bàn đóng gói có người" n={cfg.tables} unit="bàn" min={1} max={8} update={x=>setCfg({...cfg,tables:x})}/>
        <Control title="Sức chở mỗi xe" n={cfg.capacity} unit="đơn" min={20} max={120} update={x=>setCfg({...cfg,capacity:x})}/>
        <h4>Quy tắc xếp hàng</h4>
        <div className="policy">
          {POLICIES.map(id=><button key={id} onClick={()=>setCfg({...cfg,policy:id})} aria-pressed={cfg.policy===id}>
            {POLICY_LABEL[id]}{cfg.policy===id?<Check size={15}/>:<span/>}</button>)}
        </div>
        <p className="muted small">{cfg.policy==='cap80'&&'CAP80 xếp theo mốc sớm hơn giữa hạn xuất và lúc phát hành cộng 80 phút. Hạn cam kết giữ nguyên. '}Áp dụng cho cả lấy, gói và xuất xe. Công việc đang làm không bị ngắt. Mỗi bàn cần một người suốt 12 giờ.</p>
        <button className="primary full" onClick={()=>apply(candidate)}><Play size={16}/>Phát lại phương án B</button>
        <button className="secondary full" onClick={()=>apply(base)}>Trở về ca gốc A</button>
      </section>
      <section className="card compare">
        <div className="title-row"><h2>So sánh kết quả</h2><span className="small dim">A <ArrowRight size={13}/> B</span></div>
        <p className="muted">A dùng 9 người lấy, 4 bàn gói và 68 đơn/xe, theo thứ tự đến. B · {planLabel(cfg)}.</p>
        <div className="table-wrap"><table><thead><tr><th>Chỉ số cả ca</th><th>Ca gốc A</th><th>Phương án B</th><th>Chênh lệch</th></tr></thead>
          <tbody>{rows.map(r=><Comparison row={r} key={r[0]}/>)}</tbody></table></div>
        <h4>Tỷ lệ đúng hạn theo dịch vụ</h4>
        <div className="service-diff">{a.services.map((g,i)=><div key={g.service}><span><Dot color={SERVICE_COLORS[g.service]}/>{g.service}</span>
          <b>{pct(g.rate)} <ArrowRight size={12}/> {pct(b.services[i].rate)}</b></div>)}</div>
        <div className="callout"><Info size={16}/><span>
          {a.s.sla.due?('Trong '+fmt(a.s.sla.due)+' đơn đến hạn, B '+(delta===0?'giữ nguyên số đơn trễ':(delta<0?'giảm ':'tăng ')+fmt(Math.abs(delta))+' đơn trễ')+'. '):'Chưa có đơn đến hạn. '}
          {b.s.at>b.s.shipped?fmt(b.s.at-b.s.shipped)+' đơn còn mở khi hết ca. ':''}
          {b.hours===a.hours?'Tổng giờ công không đổi. ':''}
          {cfg.pickers<BASE.pickers && cfg.tables>BASE.tables?'Việc điều chuyển cần bàn trống và người biết đóng gói. ':''}
          Kết quả mô phỏng phụ thuộc giả định thời gian thao tác và đủ hàng.</span></div>
      </section>
    </div>
  </div>
}
