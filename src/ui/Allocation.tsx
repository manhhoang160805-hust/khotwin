import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronRight, Download, ListFilter } from 'lucide-react'
import { allocations, frontier, gridCsv, rank, score, type Goal, type Candidate } from '../core/search'
import { POLICIES, POLICY_LABEL, type Config, type Demand } from '../core/model'
import { sameConfig } from '../core/experiments'
import { Modal, download, fmt, min } from './common'

type Props={demand:Demand[];cfg:Config;apply:(a:Config)=>void;close:()=>void}
export function Allocation({demand,cfg,apply,close}:Props) {
  const [goal,setGoal]=useState<Goal>('deadline')
  const [items,setItems]=useState<Candidate[]>([])
  const grid=useMemo(allocations,[])
  const sorted=rank(items,goal)
  const pareto=frontier(items)
  const ready=items.length===grid.length
  useEffect(()=>{
    let next=0, frame=0
    const result:Candidate[]=[]
    const step=()=>{
      result.push(score(demand,grid[next++]))
      setItems(result.slice())
      if (next<grid.length)frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[grid,demand])
  return <Modal title="Phân bổ 13 người" close={close} icon={ListFilter} wide>
    <p className="muted">Thử đủ 8 cách chia nhân sự giữa lấy hàng và đóng gói, mỗi cách với {POLICIES.length} quy tắc xếp hàng. Xe giữ mức 68 đơn/chuyến. Giả định có thể chuyển người và mở các bàn còn trống.</p>
    <div className="objectives"><div className="segments">
      <button aria-pressed={goal==='deadline'} onClick={()=>setGoal('deadline')}>Ưu tiên đúng hạn</button>
      <button aria-pressed={goal==='cycle'} onClick={()=>setGoal('cycle')}>Ưu tiên tốc độ</button>
    </div><button className="text-link" disabled={!ready} onClick={()=>download('khotwin-'+grid.length+'-phuong-an.csv',gridCsv(items))}><Download size={15}/> Xuất CSV</button></div>
    <p className="muted">{goal==='deadline'?'Xếp theo ít đơn trễ, rồi ít đơn còn mở, sau đó P95 xử lý ngắn.':'Xếp theo ít đơn còn mở, rồi P95 xử lý ngắn, sau đó ít đơn trễ.'} P95 chỉ tính các đơn đã xuất.</p>
    {!ready?<p className="empty" role="status">Đang tính {items.length} / {grid.length} phương án…</p>:<>
      <div className="recommend">
        <span><Check size={17}/></span>
        <div><b>{sorted[0].cfg.pickers} người lấy · {sorted[0].cfg.tables} bàn gói · {POLICY_LABEL[sorted[0].cfg.policy]}</b>
          <p>{fmt(sorted[0].late)} đơn trễ · {fmt(sorted[0].open)} đơn còn mở · P95 {min(sorted[0].p95)}</p></div>
        <button className="primary" onClick={()=>apply(sorted[0].cfg)}>Chọn B</button></div>
      <div className="alloc-table table-wrap">
        <table><thead><tr><th>Người lấy / Bàn</th><th>Quy tắc</th><th>Trễ</th><th>Còn mở</th><th>P95 xử lý</th><th>Chọn</th></tr></thead>
        <tbody>{sorted.map((item,i)=><tr key={i} className={sameConfig(cfg,item.cfg)?'current':''} onClick={()=>apply(item.cfg)}>
          <td>{item.cfg.pickers} / {item.cfg.tables} {pareto.includes(item)&&<span title="Phương án Pareto" className="green">◆</span>}</td>
          <td>{item.cfg.policy.toUpperCase()}</td><td>{fmt(item.late)}</td><td>{fmt(item.open)}</td>
          <td>{min(item.p95)}</td><td><button aria-label={'Chọn hạng '+(i+1)} onClick={e=>{e.stopPropagation();apply(item.cfg)}}><ChevronRight size={16}/></button></td>
        </tr>)}</tbody></table>
      </div>
      <p className="muted"><span className="green">◆</span> Không có phương án khác tốt hơn ở một chỉ số mà vẫn giữ được hai chỉ số còn lại. FIFO ưu tiên thứ tự đến. EDD ưu tiên hạn xuất gần nhất. CAP80 dùng mốc sớm hơn giữa hạn xuất và 80 phút sau khi phát hành để xếp hàng.</p>
    </>}
  </Modal>
}
