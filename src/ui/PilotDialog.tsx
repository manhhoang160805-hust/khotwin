import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowLeft, Box, ChevronDown, CircleAlert, CircleCheck, FileUp, ListChecks, Play } from 'lucide-react'
import { PILOT, pilotCsv, readPilotLog, runPilot, type PilotReport, type PilotRow, type SourceFile } from '../core/pilot'
import { pilotSamples } from '../core/pilotSamples'
import { Modal, download, fmt, pct, type Dataset } from './common'
import './pilot.css'

type Props={back:()=>void;close:()=>void;load:(data:Dataset,message:string)=>void}
const message=(error:unknown)=>error instanceof Error?error.message:'Không đọc được bộ dữ liệu.'
const signed=(n:number,places=0)=>(n>0?'+':'')+fmt(n,places)
const accuracy=(n:number)=>Math.abs(Math.abs(n)-PILOT.ratePp)<.005&&Math.abs(n)!==PILOT.ratePp?4:2
const nextFrame=()=>new Promise<void>(resolve=>setTimeout(resolve,0))
export function PilotDialog({back,close,load}:Props) {
  const [report,setReport]=useState<PilotReport>()
  const [split,setSplit]=useState<'fit'|'test'>('test')
  const [detail,setDetail]=useState('')
  const [error,setError]=useState('')
  const [progress,setProgress]=useState<number|null>(null)
  const files=useRef<SourceFile[]>([])
  const alive=useRef(true)
  const detailRow=useRef<HTMLTableRowElement>(null)
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[])
  useLayoutEffect(()=>{
    detailRow.current?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[detail,report])
  const busy=progress!==null
  async function start(selected?:SourceFile[]) {
    setProgress(0);setReport(undefined);setDetail('');setError('');files.current=[]
    try {
      await nextFrame()
      if(!alive.current)return
      const input=selected??pilotSamples()
      const result=await runPilot(input,async n=>{
        setProgress(n)
        await nextFrame()
        if(!alive.current)throw Error('Đã hủy.')
      })
      if(!alive.current)return
      files.current=input
      const problem=result.rows.find(r=>r.errors.length>0)
      setSplit(problem?.split??'test');setDetail(problem?.id??'')
      setReport(result)
    } catch(e) {if(alive.current)setError(message(e))}
    finally {if(alive.current)setProgress(null)}
  }
  async function replay(row:PilotRow) {
    const name=row.id+'.csv'
    const file=files.current.find(f=>f.name.toLowerCase()===name.toLowerCase())
    if(!file)return
    try {
      const {shift,demand}=await readPilotLog(file)
      if(alive.current&&files.current.includes(file))load({title:name,mode:'log',original:shift,demand},
        'Đã mở '+row.id+(row.origin==='sample'?' giả lập':'')+'. Vào Kịch bản để xem sai số từng mốc.')
    }catch(e){if(alive.current)setError(message(e))}
  }
  const locked=report?.status==='blocked',ok=report?.status==='pass'
  return <Modal title="Kiểm tra 20 ca" icon={ListChecks} close={close} wide>
    <div className="pilot">
      <div className="title-row wrap">
        <button className="text-link" onClick={back}><ArrowLeft size={15}/>Dữ liệu ca kho</button>
        <div className="row wrap">
          <button className="secondary" disabled={busy} onClick={()=>start()}><Play/>Chạy 20 ca mẫu</button>
          <label className="upload secondary"><FileUp/>Chọn 21 tệp CSV
            <input type="file" accept=".csv,text/csv" multiple aria-label="Chọn 21 tệp CSV" disabled={busy}
              onChange={e=>{const selected=Array.from(e.currentTarget.files??[])
                e.currentTarget.value='';if(selected.length)void start(selected)}}/></label>
          {report&&<button className="primary" onClick={()=>download('khotwin-doi-soat-20-ca.csv',pilotCsv(report))}><ArrowDownToLine/>Xuất kết quả</button>}
        </div>
      </div>
      {error&&<div role="alert" className="callout warn"><CircleAlert size={16}/>{error}</div>}
      {busy&&<div className="pilot-loading" role="status"><span>Đang kiểm tra {progress}/20 ca</span>
        <progress max={20} value={progress??0}/></div>}
      {!report&&!busy&&<>
        <div className="pilot-intro">
          <h3>Mô hình A có mô tả sát ca thực tế?</h3>
          <p>Giữ nguyên 9 người lấy, 4 bàn gói, 68 đơn mỗi chuyến và quy tắc đến trước làm trước. Kiểm tra dữ liệu trước khi tính sai số.</p>
          <ol>
            <li><b>Đối soát 20 ca.</b> Khớp số đơn và sản phẩm với bảng tổng độc lập, đủ mốc cho ít nhất 99% đơn đã xuất.</li>
            <li><b>Tách hai nhóm.</b> 10 ca tham chiếu để xem sai lệch, 10 ca kiểm tra gồm cả ngày thường và cao điểm. Mỗi ca chỉ dùng một lần.</li>
            <li><b>Đánh giá 10 ca kiểm tra.</b> Ít nhất 8 ca phải đồng thời lệch không quá 2 điểm phần trăm về tỷ lệ đúng hạn và 5 phút về P95 chờ gói.</li>
          </ol>
        </div>
        <div className="callout"><ListChecks size={16}/><span>Chọn cùng lúc <b>doi-soat.csv</b> và 20 nhật ký theo tên mã ca, chẳng hạn <b>KT-01.csv</b>. Dùng tệp UTF-8 và nhật ký đã chuẩn hóa, tối đa 8 MiB mỗi ca. Tệp được đọc tại máy.</span></div>
        <div className="title-row wrap"><p className="muted">Bộ mẫu giả lập nhằm kiểm tra phần mềm. Các ngưỡng do nhóm đề xuất.</p>
          <button className="text-link" onClick={async()=>download('doi-soat.csv',await pilotSamples()[0].text())}><ArrowDownToLine size={15}/>Tải bảng đối soát mẫu</button></div>
      </>}
      {report&&<>
        <div className={'pilot-verdict '+(ok?'success':'')} role="status">
          {ok?<CircleCheck size={20}/>:<CircleAlert size={20}/>}
          <div><strong>{locked?'Dừng đánh giá · '+(20-report.valid)+' ca có lỗi dữ liệu':
            (ok?'Đạt ngưỡng đề xuất':'Chưa đạt ngưỡng')+' · '+report.passed+'/10 ca kiểm tra đạt cả hai tiêu chí'}</strong>
            <p>{report.origin==='sample'?'Dữ liệu giả lập':'Nguồn do bên cung cấp khai báo'} · {report.valid}/20 ca hợp lệ
              {locked?' · Sửa tệp lỗi và nạp lại cả bộ.':' · Ca thường '+report.normal.passed+'/'+report.normal.total+' · Cao điểm '+report.peak.passed+'/'+report.peak.total}</p></div>
        </div>
        <div className="title-row wrap">
          <div className="row phase-filter" aria-label="Nhóm ca">
            {(['test','fit'] as const).map(group=>{
              const bad=report.rows.filter(r=>r.split===group&&r.errors.length).length
              return <button key={group} aria-pressed={split===group} onClick={()=>{setSplit(group);setDetail('')}}>
                {group==='test'?'10 ca kiểm tra':'10 ca tham chiếu'}{bad>0&&' · '+bad+' lỗi'}</button>})}
          </div>
          <span className="muted small">{split==='test'?'Cần 8/10 ca trong ngưỡng':'Không tính vào kết quả'} · Bấm mã ca để xem</span>
        </div>
        <div className="table-wrap" key={split}><table aria-label={split==='test'?'Kết quả kiểm tra':'Đối chiếu tham chiếu'}>
          <thead><tr><th>Mã ca</th><th>Tải</th><th>Độ phủ</th><th>Đúng hạn gốc</th><th>Mô hình A</th>
            <th><span className="pilot-large">Lệch (điểm %)</span><span className="pilot-small">Lệch hạn</span></th>
            <th>Lệch P95<span className="pilot-large"> gói</span></th><th>Kết quả</th></tr></thead>
          <tbody>{report.rows.filter(r=>r.split===split).map(r=>{
            const s=r.score,expanded=r.id===detail
            return <Fragment key={r.id}>
              <tr className={expanded?'showing':''}>
                <td><button className="text-link" aria-expanded={expanded} onClick={()=>setDetail(expanded?'':r.id)}>
                  {r.id}<ChevronDown size={13}/></button><small className="pilot-small">{r.load==='peak'?'Cao điểm':'Thường'}</small></td>
                <td>{r.load==='peak'?'Cao điểm':'Thường'}</td><td>{pct(r.coverage??null,2)}</td>
                <td>{pct(s?.observedRate??null,2)}</td><td>{pct(s?.modelRate??null,2)}</td>
                <td className={s&&!s.rateOk?'warn-text':''}>{s?signed(s.deltaPp,accuracy(s.deltaPp)):'—'}</td>
                <td className={s&&!s.waitOk?'warn-text':''}>{s?signed(s.deltaSeconds)+' s':'—'}</td>
                <td className={s?.pass?'green':'warn-text'}>{!s?'Lỗi dữ liệu':s.pass?'Đạt':'Lệch'}</td>
              </tr>
              {expanded&&<tr ref={detailRow} className="pilot-expanded"><td className="pilot-detail" colSpan={8}>
                <div className="title-row wrap">
                  <div>
                    <b>{r.id} · {fmt(r.orders)} đơn · {fmt(r.units)} sản phẩm · {fmt(r.shipped)} đơn xuất theo đối soát</b>
                    {r.logOrders!==undefined&&<p>Nhật ký có {fmt(r.logOrders)} đơn, {fmt(r.logUnits!)} sản phẩm, {fmt(r.logShipped!)} đơn xuất. Bỏ qua {r.repeats} dòng lặp.</p>}
                    <p className="pilot-small">Độ phủ {pct(r.coverage??null,2)}. Đúng hạn gốc {pct(s?.observedRate??null,2)}, mô hình A {pct(s?.modelRate??null,2)}.</p>
                    {s&&<p>Đúng hạn theo đối soát {r.met}/{r.due}, mô hình {s.modelMet}/{r.due}. P95 chờ gói lần lượt {fmt(s.observedP95)} s và {fmt(s.modelP95)} s.</p>}
                    {r.errors.map((detail,i)=><p key={i} className="warn-text">{detail}</p>)}
                  </div>
                  {s&&<button className="secondary" onClick={()=>replay(r)}><Box/>Phát lại ca {r.id}</button>}
                </div>
              </td></tr>}
            </Fragment>
          })}</tbody>
        </table></div>
        <p className="muted">Lệch = mô hình A trừ số đối chiếu. Ngưỡng tuyệt đối ≤ {PILOT.ratePp} điểm phần trăm đúng hạn và ≤ {PILOT.waitSeconds} giây chờ gói P95.
          {' '}Bộ thử không tự điều chỉnh tham số hay cấp phép triển khai. Xuất kết quả trước khi đóng hoặc phát lại một ca.</p>
      </>}
    </div>
  </Modal>
}
