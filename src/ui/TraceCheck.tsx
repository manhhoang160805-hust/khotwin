import { useMemo } from 'react'
import { ArrowRight, Download, FileChartColumn, Info, ScanSearch } from 'lucide-react'
import { EVENTS, END, type Shift } from '../core/model'
import { validateTrace, residualCsv } from '../core/validation'
import { download, fmt, pct, type Inspect } from './common'

const secs=(n:number|null)=>n===null?'—':fmt(n,1)+' s'
export function TraceCheck({log,openData,inspect}:{log:Shift;openData:()=>void;inspect:Inspect}) {
  const check=useMemo(()=>validateTrace(log),[log])
  const {steps,recorded:a,simulated:b}=check
  const identical=steps.every(r=>!r.simulatedOnly&&!r.recordedOnly&&!r.maximum)
  const head=steps.at(-1)!
  return <div className="page-body validation">
    <div className="page-head"><div><span className="eyebrow">Nhật ký CSV · {fmt(log.orders.length)} đơn</span><h1>Đối chiếu mô hình</h1></div>
      <div className="row wrap">
        <button className="secondary" onClick={()=>download('khotwin-sai-so.csv',residualCsv(check))}><Download size={16}/>Xuất sai số</button>
        <button className="primary" onClick={openData}>Chọn dữ liệu <ArrowRight size={16}/></button>
      </div></div>
    <div className="figures">
      <div><span>Đơn xuất trong nhật ký</span><b>{fmt(a.s.shipped)}</b><small>Mô hình A · {fmt(b.s.shipped)}</small></div>
      <div><span>Đúng hạn trong nhật ký</span><b>{pct(a.s.sla.rate,2)}</b><small>Mô hình A · {pct(b.s.sla.rate,2)}</small></div>
      <div><span>Đỉnh chờ gói trong nhật ký</span><b>{fmt(a.queues.pack.peak)} <em>đơn</em></b><small>Mô hình A · {fmt(b.queues.pack.peak)} đơn</small></div>
      <div><span>Sai số tuyệt đối giờ xuất</span><b>{secs(head.mae)}</b><small>Trung bình trên {fmt(head.n)} đơn khớp mốc</small></div>
    </div>
    <section className="card">
      <h2><FileChartColumn/>Sai số theo mốc</h2>
      <p className="muted">Giữ nguyên nhật ký. Từ các đơn OMS, chạy riêng ca A với 9 người lấy, 4 bàn đóng gói, FIFO và 68 đơn/xe. Ghép theo mã đơn và mốc. Sai số dương nghĩa là mô hình hoàn thành muộn hơn nhật ký.</p>
      <div className="table-wrap"><table>
        <thead><tr><th>Sự kiện</th><th>Có cả hai</th><th>Chỉ nhật ký</th><th>Chỉ mô hình</th><th>Thiếu cả hai</th><th>MAE</th><th>Lệch TB</th><th>P95 tuyệt đối</th><th>Lệch lớn nhất</th></tr></thead>
        <tbody>{steps.map(row=><tr key={row.step}>
          <td>{row.label}</td><td>{fmt(row.n)}</td><td>{fmt(row.recordedOnly)}</td><td>{fmt(row.simulatedOnly)}</td><td>{fmt(row.neither)}</td>
          <td>{secs(row.mae)}</td><td>{secs(row.bias)}</td><td>{secs(row.p95)}</td>
          <td>{row.maximum?<button className="text-link" title={row.worst+' · '+EVENTS[row.step]}
            onClick={()=>inspect({kind:'order',id:row.worst},{time:Math.min(END,log.orderById.get(row.worst)![row.step]),replace:true})}>
            {secs(row.maximum)} <ScanSearch size={14}/></button>:secs(row.maximum)}</td></tr>)}</tbody>
      </table></div>
      <p className="muted small">MAE là trung bình trị tuyệt đối của sai số. Lệch TB có dấu. Mỗi thống kê chỉ lấy những đơn có mốc ở cả hai nguồn. Bấm sai số lớn nhất để mở đơn trong nhật ký.</p>
      <div className="callout"><Info size={16}/><span>
        {identical?'Các mốc hiện có trùng nhau. Nhật ký sinh từ chính ca A chỉ kiểm tra khả năng tái lập. ':'Sai lệch có thể đến từ nguồn lực, lịch xe, dữ liệu thiếu, đồng hồ lệch hoặc giả định sai. '}
        Để đánh giá độ chính xác tại kho, cần nhật ký độc lập đã chốt ca và đối soát. Muốn thử kịch bản khác, xuất đơn đầu vào rồi nhập dưới dạng danh sách đơn.</span></div>
    </section>
  </div>
}
