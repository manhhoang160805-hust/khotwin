import { useMemo, useState, type PointerEvent } from 'react'
import { Pause, Play, SkipBack, SkipForward, RotateCcw, Gauge, Clock3 } from 'lucide-react'
import { END, parseShiftClock, clamp, clock, pad, type Shift } from '../core/model'
import type { Playback } from './clock'
import { IconButton, Modal, fmt } from './common'

function JumpTime({t,close,go}:{t:number;close:()=>void;go:(t:number)=>void}) {
  const [stamp,setStamp]=useState(clock(t,true))
  const pos=parseShiftClock(stamp)
  const valid=pos!==null
  return <Modal title="Đến thời điểm" icon={Clock3} close={close}>
    <form onSubmit={e=>{e.preventDefault();if(valid){go(pos);close()}}}>
      <p className="muted">Nhập giờ trong ca từ 06:00 đến 18:00. Có thể nhập cả giây.</p>
      <label className="input-field jump-input"><Clock3 size={17}/>
        <input data-first aria-label="Giờ cần xem" placeholder="HH:MM:SS" maxLength={8}
          onFocus={e=>e.currentTarget.select()} value={stamp} onChange={e=>setStamp(e.target.value.trim())}
          autoComplete="off" spellCheck={false} aria-invalid={!valid}/></label>
      <div className="jump-actions"><button className="secondary" type="button" onClick={()=>setStamp(clock(clamp((valid?pos:t)-300,0,END),true))}>−5 phút</button>
        <button className="secondary" type="button" onClick={()=>setStamp(clock(clamp((valid?pos:t)+300,0,END),true))}>+5 phút</button>
        <button type="submit" className="primary" disabled={!valid}>Xem mốc này</button></div>
    </form>
  </Modal>
}

export function Timeline({p,shift}:{p:Playback;shift:Shift}) {
  const {t,playing,speed,toggle,setSpeed,seek}=p
  const [hover,setHover]=useState<number|null>(null)
  const [jump,setJump]=useState(false)
  const bins=useMemo(()=>{
    const n=216, step=END/n, levels=Array<number>(n).fill(0)
    for (const o of shift.orders) {
      const i=Math.ceil(o.at/step)
      if (i<n)levels[i]++
      const j=Math.ceil(o.shipped/step)
      if(j<n)levels[j]--
    }
    for(let i=1;i<n;i++)levels[i]+=levels[i-1]
    return levels
  },[shift])
  const max=Math.max(...bins,1)
  const onMove=(e:PointerEvent<HTMLDivElement>)=>{
    const r=e.currentTarget.getBoundingClientRect()
    setHover(clamp((e.clientX-r.left)/r.width,0,1))
  }
  const ratio=t/END
  return <footer className="timeline" aria-label="Điều khiển phát lại">
    <div className="play-block">
      <div className="play-buttons">
        <IconButton label="Về đầu ca" icon={SkipBack} onClick={()=>seek(0)} size={17}/>
        <IconButton className="play" label={playing?'Tạm dừng':t===END?'Phát lại từ đầu':'Phát'} size={19}
          icon={playing?Pause:t===END?RotateCcw:Play} onClick={toggle}/>
        <IconButton label="Đến cuối ca" icon={SkipForward} onClick={()=>seek(END)} size={17}/>
      </div>
      <button className="time-label" title="Nhập giờ cần xem" aria-label={'Đến thời điểm · '+clock(t,true)}
        onClick={()=>{p.setPlaying(false);setJump(true)}}><strong>{clock(t,true)}</strong><span>{playing?'Đang phát':t===END?'Kết thúc ca':'Tạm dừng'}</span></button>
      {jump&&<JumpTime t={t} go={seek} close={()=>setJump(false)}/>}
    </div>
    <div className="track" onPointerMove={onMove} onPointerLeave={()=>setHover(null)}>
      <div className="levels" aria-hidden="true">
        {bins.map((v,i)=><i key={i} className={i/bins.length<ratio?'past':''} style={{height:Math.max(6,v/max*100)+'%'}}/>)}
      </div>
      <div className="baseline"><span style={{width:100*ratio+'%'}}/></div>
      <span className="needle" style={{left:ratio*100+'%'}}/>
      <div className="ticks">{Array.from({length:13},(_,i)=><span key={i} style={{left:i/12*100+'%'}}>{pad(i+6)}:00</span>)}</div>
      <input aria-label="Thời điểm phát lại" aria-valuetext={clock(t,true)} type="range" min={0} max={END} step={1} value={t}
        onChange={e=>seek(e.currentTarget.valueAsNumber)}/>
      {hover!==null && <div className="track-hint" style={{left:clamp(hover*100,13,87)+'%'}}>
        <b>{clock(hover*END,true)}</b> · {fmt(shift.orders.filter(o=>o.at<=hover*END && o.shipped>hover*END).length)} đơn chưa xuất
      </div>}
    </div>
    <div className="speed"><div className="speed-caption"><Gauge size={14}/> Tốc độ phát</div>
      <div className="segments">{[1,6,60,240].map(v=><button key={v} aria-pressed={speed===v} onClick={()=>setSpeed(v)}>{v}×</button>)}</div>
    </div>
  </footer>
}
