import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Box, ChartNoAxesCombined, CheckCircle2, ChevronDown, CircleHelp, Download, FileClock, FlaskConical,
  Menu, Search, X, type LucideIcon } from 'lucide-react'
import { snapshot } from './core/metrics'
import { BASE, type Layer, type Selection, type Shift, type View } from './core/model'
import { sameConfig } from './core/experiments'
import { Scene, type CameraState } from './ui/Scene'
import { Summary } from './ui/Summary'
import { Inspector } from './ui/Inspector'
import { Timeline } from './ui/Timeline'
import { Analysis } from './ui/Analysis'
import { Lab } from './ui/Lab'
import { Journal } from './ui/Journal'
import { Dialogs, demo } from './ui/Dialogs'
import { IconButton, describe, type Dataset, type DialogId, type Inspect, type Panel, type Screen } from './ui/common'
import { FIRST, usePlayback } from './ui/clock'
import { exportScene, exportView } from './ui/capture'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './styles.css'
import './ui/pages.css'
import './ui/layout.css'

const links: [Screen,string,LucideIcon][] = [
  ['map','Mô hình 3D',Box],['analysis','Phân tích',ChartNoAxesCombined],
  ['lab','Kịch bản',FlaskConical],['journal','Nhật ký',FileClock],
]
function toSelection(panel:Panel|undefined):Selection|null {
  if (!panel) return null
  if(panel.kind==='flow'||panel.kind==='lane'||panel.kind==='service'||panel.kind==='late') return null
  return panel
}
function App() {
  const p=usePlayback()
  const [dataset,setDataset]=useState(()=>demo())
  const [shift,setShift]=useState(dataset.original)
  const [screen,setScreen]=useState<Screen>('map')
  const [layer,setLayer]=useState<Layer>('none')
  const [cam,setCam]=useState<CameraState>({view:'overview',top:false})
  const [large,setLarge]=useState(false)
  const [dialog,setDialog]=useState<DialogId|null>(null)
  const [history,setHistory]=useState<Panel[]>([])
  const [message,setMessage]=useState('')
  const [mobileMenu,setMobileMenu]=useState(false)
  const s=useMemo(()=>snapshot(shift,p.t),[shift,p.t])
  const panel=history.at(-1)
  const alt=dataset.mode!=='log'&&(!!shift.transition||!sameConfig(shift.config,BASE))
  const navigate=(v:Screen)=>{
    setDialog(null);setMobileMenu(false)
    if(v!=='map') {p.setPlaying(false);setLayer('none')}
    if(screen!==v)document.querySelector('.pages')?.scrollTo(0,0)
    setScreen(v)
  }
  const show=(id:DialogId)=>{setMobileMenu(false);p.setPlaying(false);setDialog(id)}
  function look(view:View){setCam({view,top:false})}
  const seek=(t:number)=>{p.setPlaying(false);p.seek(t)}
  const inspect:Inspect=(item,opts={})=>{
    navigate('map')
    setLarge(false)
    setHistory(prev=>opts.replace||screen!=='map'?[item]:prev.concat(item).slice(-20))
    if(opts.view)look(opts.view)
    if(opts.time!=null)seek(opts.time)
    else p.setPlaying(false)
  }
  const closePanel=()=>setHistory([])
  const back=()=>setHistory(prev=>prev.slice(0,-1))
  function reset(next:Shift,t:number,msg:string){
    navigate('map');closePanel();look('overview');setLayer('none');setLarge(false)
    setShift(next);seek(t);setMessage(msg)
  }
  function load(data:Dataset,msg:string) {
    setDataset(data)
    const stamp=data.mode==='demo'?FIRST:Math.min(43200,(data.demand[0]?.at??0)+900)
    reset(data.original,stamp,msg)
  }
  function apply(next:Shift,time?:number,orderId?:string){
    reset(next,time??next.transition?.time??p.t,'Đang xem · '+describe(next,dataset))
    if(orderId)setHistory([{kind:'order',id:orderId}])
  }

  useEffect(()=>{
    if(!message)return
    const id=window.setTimeout(()=>setMessage(''),3800)
    return ()=>window.clearTimeout(id)
  },[message])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(dialog || document.querySelector('dialog[open]'))return
      if(e.key==='Escape'){
        if(mobileMenu)setMobileMenu(false)
        else if(large)setLarge(false)
        else if(panel)back()
        return
      }
      if(e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable=true]'))return
      if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key==='k')){e.preventDefault();show('search');return}
      if(screen!=='map'||e.ctrlKey||e.metaKey||e.altKey)return
      if(e.key===' ' && !(e.target instanceof HTMLButtonElement)){e.preventDefault();p.toggle()}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();p.seek(p.exact.current+(e.key==='ArrowRight'?300:-300))
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  const source=dataset.mode==='log'?'Phát lại CSV':dataset.mode==='orders'?'Mô phỏng CSV':'Dữ liệu mô phỏng'
  return <div className={'app'+(screen==='map'?' map-open':'')}>
    <header className="header">
      <IconButton className="hamburger" label="Điều hướng" icon={mobileMenu?X:Menu} onClick={()=>setMobileMenu(!mobileMenu)}/>
      <button className="brand" onClick={()=>{navigate('map');look('overview');closePanel();setLarge(false)}} aria-label="KhoTwin · Toàn cảnh">
        <img src="/box.svg" alt=""/><strong>KhoTwin</strong>
      </button>
      <nav aria-label="Màn hình" className={mobileMenu?'opened':''}>
        {links.map(([id,label,Icon])=><button key={id} aria-current={screen===id?'page':undefined} onClick={()=>navigate(id)}><Icon/>{label}</button>)}
      </nav>
      <div className="spacer"/>
      <div className="header-tools">
        <button className="source-pill" title="Chọn dữ liệu và nhập CSV" onClick={()=>show('data')}><i/>{source}<ChevronDown size={13}/></button>
        <span className="vline"/>
        <IconButton label="Tìm kiếm ( / )" icon={Search} size={18} onClick={()=>show('search')}/>
        <IconButton label="Xuất dữ liệu và ảnh" icon={Download} size={18} onClick={()=>show('save')}/>
        <IconButton label="Hướng dẫn" icon={CircleHelp} size={18} onClick={()=>show('help')}/>
      </div>
    </header>
    <main className={'map'+(large?' expanded':'')+(panel?' inspecting':'')} hidden={screen!=='map'}>
      <Scene {...{shift,p,inspect,s,cam,setCam,layer,setLayer,large,setLarge}} sel={toSelection(panel)}/>
      {alt&&<button className="active-plan" onClick={()=>navigate('lab')}><FlaskConical size={15}/>{describe(shift,dataset)}<ChevronDown size={13}/></button>}
      {!large && (panel?<Inspector key={JSON.stringify(panel)} panel={panel} {...{shift,inspect,s,seek,back,layer}} log={dataset.mode==='log'}
        t={p.t} close={closePanel} focus={look} lab={()=>navigate('lab')}/>:
        <Summary key={dataset.title} {...{s,shift,inspect}} t={p.t} info={()=>show('help')} analysis={()=>navigate('analysis')}/>)}
    </main>
    {screen==='map'?<Timeline {...{p,shift}}/>:<main className="pages" key={screen}>
      {screen==='analysis'?<Analysis {...{shift,dataset,inspect}} lab={()=>navigate('lab')} info={()=>show('help')}/>:
        screen==='lab'?<Lab dataset={dataset} current={shift} time={p.t} apply={apply} inspect={inspect} openData={()=>show('data')}/>:
          <Journal {...{shift,inspect}} t={p.t}/>}
    </main>}
    {message&&<div className="toast" role="status"><CheckCircle2 size={17}/>{message}</div>}
    {dialog&&<Dialogs id={dialog} close={()=>setDialog(null)} {...{shift,dataset,load,inspect}} t={p.t}
      sceneAvailable={screen==='map'&&!!document.querySelector('.canvas-wrap canvas')}
      picture={(sceneOnly=false)=>{
        setDialog(null)
        setMessage('Đang tạo ảnh…')
        const shot=sceneOnly?exportScene(p.t):exportView(p.t,screen)
        shot.then(()=>setMessage(sceneOnly?'Đã tạo ảnh mô hình 3D.':'Đã tạo ảnh giao diện.')).catch((err)=>{
          console.error('Lỗi khi xuất ảnh',err)
          setMessage('Không xuất được ảnh trên trình duyệt này.')
        })
      }}/>}
  </div>
}
const root=import.meta.hot?.data.root??createRoot(document.getElementById('root')!)
if(import.meta.hot)import.meta.hot.data.root=root
root.render(<App/>)
