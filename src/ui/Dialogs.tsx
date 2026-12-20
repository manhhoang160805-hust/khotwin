import { useMemo, useState, type ChangeEvent } from 'react'
import { ArrowDownToLine, ArrowRight, Camera, ChevronRight, CircleHelp, Database, Download, FileSpreadsheet, FileUp, History, ListChecks,
  Info, MapPin, Package, Search, Shuffle, Truck, UserRound, Warehouse, type LucideIcon } from 'lucide-react'
import { CSV_LIMIT, csv, exportDemand, exportLog, importDemand, importLog } from '../core/csv'
import { DEFAULT_SEED, MILESTONES, ZONES, clock, pad, pickerName, slotName, statusOf, tableName, type Shift, type View, type Zone } from '../core/model'
import { generate, simulate } from '../core/simulate'
import { metrics, waitTime } from '../core/metrics'
import { columns, resultRow } from '../core/experiments'
import { Modal, describe, download, fmt, type Dataset, type DialogId, type Inspect, type Panel } from './common'
import { PilotDialog } from './PilotDialog'

export function demo(seed=DEFAULT_SEED):Dataset {
  const demand=generate(seed)
  return {mode:'demo',title:'Dữ liệu mô phỏng',demand,original:simulate(demand),seed}
}
type Props = {
  id:DialogId;close:()=>void;shift:Shift;dataset:Dataset;inspect:Inspect;load:(data:Dataset,message:string)=>void;t:number
  picture:(sceneOnly?:boolean)=>void;sceneAvailable:boolean
}
function DataDialog({dataset,load,close}:Props) {
  const [err,setErr]=useState(''),[busy,setBusy]=useState(false)
  const [pilot,setPilot]=useState(false)
  async function choose(e:ChangeEvent<HTMLInputElement>,mode:'orders'|'log') {
    const file=e.target.files?.[0]
    e.currentTarget.value=''
    if(!file)return
    setBusy(true);setErr('')
    try {
      if(file.size>CSV_LIMIT)throw Error('Tệp lớn hơn 8 MB.')
      const text=await file.text()
      if(mode==='orders'){
        const demand=importDemand(text)
        load({title:file.name,mode,original:simulate(demand),demand},'Đã mô phỏng '+fmt(demand.length)+' đơn hàng.')
      } else {
        const {demand,shift,repeats}=importLog(text)
        load({title:file.name,mode,original:shift,demand},'Đã nạp '+fmt(shift.events.length)+' sự kiện. Bỏ qua '+repeats+' dòng lặp.')
      }
    } catch(err){setErr(err instanceof Error?err.message:'Không đọc được CSV.')}
    finally {setBusy(false)}
  }
  if(pilot)return <PilotDialog back={()=>setPilot(false)} close={close} load={load}/>
  return <Modal title="Dữ liệu ca kho" icon={Database} close={close}>
    <div className="source-info"><Database size={20}/><div><b>{dataset.title}</b>
      <p>{fmt(dataset.demand.length)} đơn · {dataset.mode==='log'?'Phát lại từ tệp':'Mô phỏng từ đơn hàng'} {dataset.seed!=null?'· Seed '+dataset.seed:''}</p></div></div>
    <h4>Nhập CSV từ máy</h4>
    <p className="muted">Tệp được xử lý trong trình duyệt và chỉ giữ trong phiên này. Tối đa 8 MB, dùng UTF-8 và dấu phẩy. Giờ địa phương 06:00–18:00.</p>
    {(['orders','log'] as const).map(mode=><div className="import-row" key={mode}>
      <div><b>{mode==='orders'?'Danh sách đơn hàng':'Nhật ký đã chuẩn hóa'}</b>
        <p>{mode==='orders'?'Tạo lịch mới, thử được các kịch bản.':'Phát đúng mốc trong tệp. Mở Kịch bản để đo sai số mô hình.'}</p>
        <button className="sample-link" onClick={()=>{
          const d=generate().slice(0,48)
          if (mode==='orders')download('don-hang.csv',exportDemand(d))
          else download('nhat-ky.csv',exportLog(simulate(d)))
        }}><ArrowDownToLine size={13}/>Tải mẫu {mode==='orders'?'đơn':'nhật ký'}</button>
        {mode==='log'&&<button className="sample-link" onClick={()=>download('nhat-ky-doi-chieu.csv',
          exportLog(simulate(generate().slice(0,48),{pickers:7,tables:3,capacity:20,policy:'edd'})))}>
          <ArrowDownToLine size={13}/>Mẫu lệch để đối chiếu</button>}
      </div>
      <label className="secondary upload"><FileUp size={15}/>Chọn tệp<input aria-label={mode==='orders'?'Nhập đơn CSV':'Nhập nhật ký CSV'} type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>choose(e,mode)}/></label>
    </div>)}
    {err&&<p className="callout warn" role="alert">{err}</p>}
    {busy&&<p role="status">Đang kiểm tra dữ liệu…</p>}
    <button className="pilot-link" disabled={busy} onClick={()=>setPilot(true)}><ListChecks size={19}/>
      <span><b>Kiểm tra 20 ca</b><small>Đối soát dữ liệu và đo sai số trên 10 ca giữ riêng</small></span><ChevronRight size={16}/></button>
    <h4>Dữ liệu mẫu</h4>
    <div className="row wrap">
      <button className="secondary" disabled={busy} onClick={()=>load(demo(),'Đã khôi phục ca mẫu ban đầu.')}><History size={15}/>Khôi phục ca gốc</button>
      <button className="secondary" disabled={busy} onClick={()=>load(demo((dataset.seed??DEFAULT_SEED)+1),'Đã tạo ca mới với cùng quy tắc sinh đơn.')}><Shuffle size={15}/>Tạo ca khác</button>
    </div>
  </Modal>
}
function SaveDialog({shift,close,dataset,picture,t,sceneAvailable}:Props) {
  const save=(name:string,body:string)=>{download('khotwin-'+name+'.csv',body);close()}
  const perOrder=()=>csv(['order_id','service','wave','slot','qty','due',...MILESTONES,'wait_pick_s','wait_pack_s','wait_ship_s','picker','table','truck'],
    shift.orders.map(o=>[o.id,o.service,o.wave,slotName(o.aisle,o.bay),o.qty,clock(o.due,true),
      ...MILESTONES.map(k=>Number.isFinite(o[k])?clock(o[k],true):''),
      ...(['pick','pack','ship'] as const).map(k=>waitTime(o,43200,k)),
      o.picker>=0?pickerName(o.picker):'',o.table>=0?tableName(o.table):'',o.truck]))
  const entries:[string,string,()=>void][]=[
    ['Đơn đầu vào',fmt(shift.orders.length)+' đơn · Có thể nhập lại',()=>save('don',exportDemand(shift.orders))],
    ['Nhật ký đầy đủ',fmt(shift.events.length)+' sự kiện · Có thể phát lại',()=>save('nhat-ky',exportLog(shift))],
    ['Hành trình từng đơn','Các mốc thời gian, nhân viên, xe và thời gian chờ',()=>save('hanh-trinh',perOrder())],
    ['KPI cả ca','Đúng hạn, hàng chờ và sản lượng',()=>{
      const row=resultRow(shift.config,metrics(shift))
      const hidden=['pickers','tables','capacity','policy','labor_h','pick_usage_pct','pack_usage_pct']
      const keys=columns.filter(k=>dataset.mode!=='log'||!hidden.includes(k))
      const m=shift.transition
      const label=(t:number)=>t<=43200?clock(t,true):''
      save('chi-so',csv(m?[...keys,'decision','handover_s','release_p09','desk_05_from']:keys,
        [[...keys.map(k=>row[columns.indexOf(k)]),
          ...(m?[label(m.time),m.handover??'',m.handover===null?'':label(m.available),label(m.deskFrom)]:[])]]))
    }],
  ]
  return <Modal title="Xuất dữ liệu và ảnh" icon={Download} close={close}>
    <p className="muted">{describe(shift,dataset)} · Cả ca 06:00 – 18:00</p>
    <div className="download-list">{entries.map(([title,desc,action])=><button key={title} onClick={action}><FileSpreadsheet size={20}/>
      <span><b>{title}</b><small>{desc}</small></span><Download size={16}/></button>)}
      <button onClick={()=>picture()}><Camera size={20}/><span><b>Ảnh giao diện</b><small>PNG · Khung nhìn hiện tại · {clock(t,true)}</small></span><Download size={16}/></button>
      {sceneAvailable&&<button onClick={()=>picture(true)}><Warehouse size={20}/><span><b>Ảnh mô hình 3D</b><small>PNG nền trong suốt · Không kèm bảng chỉ số</small></span><Download size={16}/></button>}
    </div></Modal>
}
type Result = {title:string;caption:string;panel:Panel;icon:LucideIcon;view?:View;time?:number}
function SearchDialog({shift,t,inspect,close}:Props) {
  const [q,setQ]=useState('')
  const results=useMemo(()=>{
    const items: Result[]=[]
    for(const id of Object.keys(ZONES) as Zone[])items.push({title:ZONES[id],caption:'Khu vực',panel:{kind:'zone',id},icon:MapPin,view:id})
    shift.tasks.forEach((_,id)=>items.push({title:pickerName(id),caption:'Nhân viên',panel:{kind:'picker',id},icon:UserRound,view:'storage'}))
    shift.batches.forEach((_,id)=>items.push({title:tableName(id),caption:'Bàn đóng gói',panel:{kind:'table',id},icon:Package,view:'pack'}))
    for(let i=0;i<8;i++)items.push({title:'A'+pad(i+1),caption:'Lối lấy hàng',panel:{kind:'aisle',id:i},icon:Warehouse,view:'storage'})
    for(const v of shift.trucks) items.push({title:v.id,caption:'Xe · vào '+clock(v.gate),panel:{kind:'truck',id:v.id},time:t>=v.gate&&t<v.leave?t:v.gate,icon:Truck,view:'yard'})
    for(const o of shift.orders)items.push({title:o.id,caption:o.wave+' · '+o.service+' · '+statusOf(o,t),panel:{kind:'order',id:o.id},time:Math.max(t,o.at),icon:Package})
    return items
  },[shift,t])
  const norm=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s_-]/g,'').replaceAll('đ','d')
  const text=norm(q)
  const shown=results.filter(r=>norm(r.title+' '+r.caption).includes(text))
    .sort((a,b)=>Number(norm(b.title)===text)-Number(norm(a.title)===text)).slice(0,36)
  function go(r:Result){inspect(r.panel,{view:r.view,time:r.time,replace:true})}
  return <Modal title="Tra cứu trong kho" icon={Search} close={close}>
    <label className="input-field"><Search size={18}/><input data-first type="search" value={q} placeholder="Mã đơn, lối, xe, bàn hoặc nhân viên…"
      onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&shown.length)go(shown[0])}}/></label>
    <div className="search-results">{shown.map(r=><button key={r.panel.kind+r.title} onClick={()=>go(r)}><r.icon size={17}/><span><b>{r.title}</b><small>{r.caption}</small></span><ChevronRight size={15}/></button>)}
      {!shown.length&&<p className="empty">Không tìm thấy mã hoặc khu vực phù hợp.</p>}</div>
  </Modal>
}
export function Dialogs(props:Props) {
  if(props.id==='data')return <DataDialog {...props}/>
  if(props.id==='save')return <SaveDialog {...props}/>
  if(props.id==='search')return <SearchDialog {...props}/>
  return <Modal title="Hướng dẫn & cách tính" icon={CircleHelp} wide close={props.close}>
    <div className="callout"><Info size={17}/><span>Kho HN-01 là mặt bằng giả định. Phần mềm phát lại dữ liệu mẫu hoặc CSV, chưa kết nối kho thật. Vị trí giữa hai lần quét được nội suy. Xe nâng, tồn trên kệ và một số kiện trang trí chỉ mang tính minh họa.</span></div>
    <h4>Khám phá ca kho</h4>
    <ol><li>Nhấn phát, kéo thanh thời gian hoặc bấm đồng hồ để nhập giờ chính xác. Độ cao các cột biểu diễn số đơn đã phát hành nhưng chưa xuất, lấy mẫu 200 giây một lần.</li>
    <li>Chọn khu vực, người lấy hàng, xe tải hoặc kiện đang đi trên băng chuyền. Kéo chuột trái để xoay, chuột phải để di chuyển, lăn để thu phóng.</li>
    <li>Mở Phân tích, chọn đỉnh hàng chờ và xem các đơn trong hàng. Vào Kịch bản để so sánh cùng đầu vào.</li></ol>
    <div className="keys"><kbd>Space</kbd> Phát / dừng <kbd>←</kbd><kbd>→</kbd> Lùi / tiến 5 phút <kbd>/</kbd> Tìm <kbd>Esc</kbd> Đóng</div>
    <h4>Đọc số liệu</h4>
    <dl className="glossary">
      <div><dt>Sản phẩm và UPH</dt><dd>Tổng số sản phẩm đã đóng gói từ đầu ca. UPH lấy sản lượng 60 phút gần nhất chia số giờ quan sát, quy đổi theo thời gian đã trôi nếu chưa đủ một giờ. Hai biểu đồ nhỏ hiển thị hai giờ gần nhất.</dd></div>
      <div><dt>Di chuyển</dt><dd>Tỷ trọng thời gian đi ước tính trong lúc nhân viên lấy hàng bận. Tốc độ 1,2 m/s. Thao tác gồm quét, lấy và trả kiện, không tính thời gian rảnh.</dd></div>
      <div><dt>Luồng và đợt</dt><dd>Bốn mốc lũy kế cùng lấy số đã phát hành làm mẫu số. Các thanh theo dịch vụ là số đã lấy / số đã phát hành trong đợt đang xem.</dd></div>
      <div><dt>Đúng hạn</dt><dd>Số đơn xuất trước hoặc đúng hạn chia số đơn đến hạn trong kỳ. Đơn quá hạn chưa xuất bị tính trễ. Thời điểm xuất là lúc xe rời kho, chưa bao gồm giao chặng cuối.</dd></div>
      <div><dt>Hàng chờ và P95</dt><dd>Chờ nhân viên từ khi phát hành, chờ bàn từ khi đến khu gói, chờ xe từ khi phân loại xong. P95 là giá trị thứ ⌈0,95 × n⌉ sau khi sắp tăng. Đơn đang chờ chỉ tính đến lúc quan sát.</dd></div>
      <div><dt>Nguồn dữ liệu</dt><dd>OMS phát hành đơn, WMS xử lý kho, YMS ghi mốc xe vào và rời bãi, TMS ghi xuất theo chuyến. CSV nhật ký phải theo đúng mẫu của ứng dụng.</dd></div>
      <div><dt>Kịch bản</dt><dd>FIFO lấy đơn đến trước ở từng khâu. EDD chọn hạn xuất sớm nhất. CAP80 dùng mốc sớm hơn giữa hạn xuất và thời điểm phát hành cộng 80 phút để hạn chế việc các đơn có hạn xa phải chờ. Đây là quy tắc thử nghiệm, không bảo đảm xử lý trong 80 phút.</dd></div>
      <div><dt>Thử giữa ca</dt><dd>Dùng ca A đến hết giây đã chọn. Việc đã nhận và chuyến đã chốt giữ nguyên. NV-09 hoàn tất lượt lấy rồi mới bàn giao sang bàn DG-05. Trong thời gian bàn giao, người này không làm ở cả hai khâu. Chọn một dòng để phát lại hoặc xuất từng đơn.</dd></div>
      <div><dt>Đối chiếu</dt><dd>Khi nhập nhật ký, mở Kịch bản để so sánh lịch ca A với mốc ghi trong tệp. Mẫu lệch dùng 7 người lấy, 3 bàn, 20 đơn/xe và EDD. Cả hai mẫu đều là dữ liệu mô phỏng.</dd></div>
      <div><dt>Kiểm tra 20 ca</dt><dd>Vào nguồn dữ liệu để chọn bộ mẫu hoặc tải cùng lúc bảng đối soát và 20 nhật ký. Chỉ tính điểm trên 10 ca kiểm tra. Mô hình A giữ nguyên tham số.</dd></div>
    </dl>
    <button className="secondary full" onClick={props.close}>Quay lại <ArrowRight size={14}/></button>
  </Modal>
}
