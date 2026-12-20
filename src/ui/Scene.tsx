import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { Box, Camera, ChartNoAxesCombined, Check, ChevronDown, Focus, Layers, MapPin, Maximize, Minimize,
  Minus, Mouse, Plus, Tags, X, Info, TriangleAlert } from 'lucide-react'
import { ZONES, pad, slotName, type Layer, type Selection, type Shift, type View, type Zone } from '../core/model'
import { heat, type Snapshot } from '../core/metrics'
import { mountScene } from '../scene/stage'
import { heatColor, ramp, zones } from '../scene/actors'
import { IconButton, fmt, type Inspect } from './common'
import type { Playback } from './clock'

export type CameraState = {view:View;top:boolean}
const labels: Record<Layer,string> = {none:'Tắt bản đồ nhiệt',pick:'Mật độ lấy hàng',traffic:'Lưu lượng',wait:'Ùn tắc'}
const guide:Record<Layer,string> = {
  pick:'Đếm số lần quét lấy hàng tại mỗi ô từ đầu ca. Dùng để xem mặt hàng nào nên đặt gần đầu lối.',
  traffic:'Đếm lượt đi qua mỗi ô từ đầu ca, tính riêng lượt đi và về. Đường đi được nội suy từ nhiệm vụ lấy hàng.',
  wait:'Tổng phút chờ chia cho số đơn đã đến từng hàng chờ, kể cả đơn không phải đợi. Mỗi ô thể hiện chờ lấy tại kệ. Hai khu còn lại thể hiện chờ bàn hoặc chờ xe.',
  none:'',
}
const color:Record<Zone,string>={receiving:'#67beff',storage:'#ffb740',pack:'#c399ff',shipping:'#54ddbc',yard:'#b9c8dc'}
type Stage=ReturnType<typeof mountScene>
type Options={
  shift:Shift; p:Playback; sel:Selection|null; s:Snapshot; inspect:Inspect;
  cam:CameraState; setCam:(c:CameraState)=>void
  layer:Layer; setLayer:(v:Layer)=>void
  large:boolean; setLarge:(val:boolean)=>void
}

function Fallback({shift,p,inspect,layer}:Pick<Options,'shift'|'p'|'inspect'|'layer'>) {
  const data=heat(shift,p.t,layer)
  return <div className="fallback">
    <span><TriangleAlert size={16}/> WebGL không khả dụng · Sơ đồ 2D</span>
    <div className="plan">
      <button onClick={()=>inspect({kind:'zone',id:'receiving'})}>Nhận hàng</button>
      <div className="shelves">
        {Array.from({length:8},(_,i)=><button key={i} onClick={()=>inspect({kind:'aisle',id:i})}>
          {data.cells.slice(i*8,i*8+8).map(c=><i key={c.bay} style={{background:c.value?'#'+heatColor(c.value/(data.max||1)).getHexString():undefined}}/>)}
          <span>A{pad(i+1)}</span>
        </button>)}
      </div>
      <div><button onClick={()=>inspect({kind:'zone',id:'pack'})}>Đóng gói</button>
        <button onClick={()=>inspect({kind:'zone',id:'shipping'})}>Xuất hàng</button></div>
      <button onClick={()=>inspect({kind:'zone',id:'yard'})}>Bãi xe</button>
    </div>
  </div>
}
function useStage(host:RefObject<HTMLDivElement|null>,props:Options) {
  const ref=useRef<Stage|null>(null)
  const [fallback,setFallback]=useState(false)
  const latest=useRef(props)
  latest.current=props
  useEffect(()=>{
    if (fallback || !host.current) return
    let stage:Stage|undefined
    try {
      stage=mountScene(host.current,()=>{
        const {shift,p,layer,sel}=latest.current
        return {shift,t:p.exact.current,layer,selection:sel}
      },(s)=>latest.current.inspect(s),()=>setFallback(true))
      ref.current=stage
      stage.fit(latest.current.cam.view,latest.current.cam.top,true)
    } catch(e) {
      console.warn('Không mở được WebGL. Đang dùng sơ đồ 2D.',e)
      setFallback(true)
    }
    return ()=>{ref.current=null;stage?.dispose()}
  },[host,fallback])
  useEffect(()=>{ref.current?.fit(props.cam.view,props.cam.top)},[props.cam])
  return {stage:ref,fallback}
}

export function Scene(props:Options) {
  const {shift,p,cam,setCam,layer,setLayer,inspect,large,setLarge}=props
  const [tags,setTags]=useState(true)
  const [info,setInfo]=useState(false)
  const [menu,setMenu]=useState<'camera'|'layer'|null>(null)
  const host=useRef<HTMLDivElement>(null)
  const {stage,fallback}=useStage(host,props)
  const controls=useRef<HTMLDivElement>(null)
  const h=useMemo(()=>layer==='none'?null:heat(shift,p.t,layer),[shift,p.t,layer])
  useEffect(()=>{
    const click=(e:PointerEvent)=>{if(!controls.current?.contains(e.target as Node))setMenu(null)}
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setInfo(false);setMenu(null)}}
    window.addEventListener('pointerdown',click)
    window.addEventListener('keydown',key)
    return ()=>{window.removeEventListener('pointerdown',click);window.removeEventListener('keydown',key)}
  },[])
  const views:Record<View,string>={overview:'Toàn cảnh',...ZONES}
  return <section className="scene" aria-label="Không gian nhà kho">
    {fallback ? <Fallback {...props}/> :
      <div className={'canvas-wrap'+(tags?'':' no-tags')} ref={host}>
        {zones.map(zone=><div className="tag-pos" key={zone} data-zone={zone} hidden>
          <button className="zone-tag" onClick={()=>inspect({kind:'zone',id:zone},{view:zone})}
            style={{'--spot':color[zone]} as CSSProperties}><i/>{ZONES[zone]}</button>
          <div className="stem"/>
        </div>)}
        <span className="hover-name" hidden/>
      </div>}
    <div className="scene-top" ref={controls}>
      {!fallback && <div className="drop">
        <button className="glass" aria-expanded={menu==='camera'} onClick={()=>setMenu(menu==='camera'?null:'camera')}>
          <Camera/>{views[cam.view]}<ChevronDown size={14}/>
        </button>
        {menu==='camera' && <div className="options">{(Object.keys(views) as View[]).map(v=><button key={v} onClick={()=>{
          setCam({...cam,view:v});setMenu(null)
        }}>{views[v]}{cam.view===v&&<Check/>}</button>)}</div>}
      </div>}
      <div className="drop">
        <button className={'glass'+(layer!=='none'?' selected':'')} aria-expanded={menu==='layer'} onClick={()=>setMenu(menu==='layer'?null:'layer')}>
          <Layers/>{layer==='none'?'Bản đồ nhiệt':labels[layer]}<ChevronDown size={14}/>
        </button>
        {menu==='layer' && <div className="options">{(Object.keys(labels) as Layer[]).map(v=><button key={v} onClick={()=>{
          setLayer(v);setInfo(false);setMenu(null)
          if (v!=='none') setCam({view:'overview',top:false})
        }}>{labels[v]}{layer===v&&<Check/>}</button>)}</div>}
      </div>
      <div className="spacer"/>
      {!fallback && <div className="segments glass dim-switch">{[false,true].map(top=>
        <button key={String(top)} aria-pressed={cam.top===top} onClick={()=>setCam({...cam,top})}>{top?'2D':'3D'}</button>)}</div>}
      <IconButton className="glass" label={large?'Thu gọn mô hình':'Mở rộng mô hình'} icon={large?Minimize:Maximize} onClick={()=>setLarge(!large)}/>
    </div>
    {!fallback && <div className="map-buttons">
      <IconButton className={'glass tags-button'+(!tags?' dim':'')} label={tags?'Ẩn tên khu vực':'Hiện tên khu vực'} icon={Tags} onClick={()=>setTags(!tags)}/>
      <div className="glass zoom-buttons">
        <IconButton label="Phóng to" icon={Plus} onClick={()=>stage.current?.zoom(1.27)}/>
        <IconButton label="Thu nhỏ" icon={Minus} onClick={()=>stage.current?.zoom(1/1.27)}/>
      </div>
      <IconButton className="glass" label="Đặt lại góc nhìn" icon={Focus} onClick={()=>setCam({view:'overview',top:false})}/>
    </div>}
    {h ? <div className="legend glass">
      <div className="title-row"><strong><ChartNoAxesCombined size={15}/>{labels[layer]}</strong><div className="row">
        <IconButton label="Giải thích bản đồ" icon={Info} size={15} onClick={()=>setInfo(!info)}/>
        <IconButton label="Tắt bản đồ nhiệt" icon={X} size={16} onClick={()=>setLayer('none')}/></div></div>
      <div className="ramp" style={{background:'linear-gradient(90deg,'+ramp.join(',')+')'}}/>
      <div className="title-row"><span>0</span><span>{fmt(h.max,layer==='wait'?1:0)} {layer==='wait'?'phút chờ / đơn':layer==='pick'?'lượt quét / ô':'lượt qua / ô'}</span></div>
      {h.hot.value>0 && <button className="hot-link" onClick={()=>inspect({kind:'aisle',id:h.hot.aisle})}>
        <MapPin size={13}/> Ô cao nhất · {slotName(h.hot.aisle,h.hot.bay)}{layer==='wait'?' · '+fmt(h.hot.value,1)+'′':''}</button>}
      {layer==='wait' && <div className="legend-stat">Bình quân · Gói {fmt(h.packAvg,1)}′ · Xuất {fmt(h.shipAvg,1)}′</div>}
      {info && <p>{guide[layer]}</p>}
    </div> : <div className={'warehouse-label'+(cam.view!=='overview'||cam.top?' over-model':'')}>
      <div className="warehouse-icon"><Box size={18}/></div>
      <div><b>Kho Hà Nội</b><span>HN-01 <i/> Ca ngày</span></div>
    </div>}
    {!fallback && cam.view==='overview' && !cam.top && <div className="map-hint"><Mouse size={14}/><span>Kéo để xoay</span><i/><span>Lăn để thu phóng</span></div>}
  </section>
}
