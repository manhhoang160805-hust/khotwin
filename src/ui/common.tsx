import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X, type LucideIcon } from 'lucide-react'
import { BASE, END, clamp, clock, type Demand, type Selection, type Service, type Shift, type View } from '../core/model'
import { sameConfig, planLabel } from '../core/experiments'
import type { Lane } from '../core/metrics'

export type Screen = 'map' | 'analysis' | 'lab' | 'journal'
export type DialogId = 'data' | 'save' | 'help' | 'search'
export type Dataset = { title:string; mode:'demo'|'orders'|'log'; demand:Demand[]; original:Shift; seed?:number }
export type Flow = 'at' | 'picked' | 'packed' | 'shipped'
export type Panel = Selection | {kind:'flow';id:Flow} | {kind:'service';id:Service;wave:string} |
  {kind:'lane';id:Lane} | {kind:'late';id:Service | 'all'}
export type Inspect = (item:Panel, opts?:{time?:number;view?:View;replace?:boolean})=>void

export const fmt = (v:number, places=0) => v.toLocaleString('vi-VN',{maximumFractionDigits:places,minimumFractionDigits:places})
export const pct = (v:number|null, places=1) => v===null?'—':fmt(v,places)+'%'
export const min = (v:number|null) => v==null||!Number.isFinite(v)?'—':fmt(v/60,1)+' phút'
export const fraction = (v:number,total:number) => total>0?clamp(100*v/total,0,100):0
export function describe(shift:Shift,data:Dataset) {
  if(data.mode==='log')return 'Nhật ký đã nhập'
  if(shift.transition)return 'Sau '+clock(shift.transition.time,true)+' · '+shift.config.pickers+'+'+shift.config.tables+' '+shift.config.policy.toUpperCase()
  return sameConfig(shift.config,BASE) ? 'Ca gốc' : planLabel(shift.config)
}
export function download(name:string,body:string,mime='text/csv;charset=utf-8') {
  const url=URL.createObjectURL(new Blob([body],{type:mime}))
  const a=document.createElement('a')
  a.href=url;a.download=name
  document.body.append(a)
  a.click();a.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}
export function IconButton({icon:Icon,label,size=17,className='',...props}:ButtonHTMLAttributes<HTMLButtonElement> & {
  icon:LucideIcon;label:string;size?:number
}) {
  return <button type="button" title={label} aria-label={label} className={'icon-btn '+className} {...props}><Icon size={size}/></button>
}
export function Dot({color}:{color:string}) {return <i className="dot" style={{background:color}}/>}
export function Bar({color,value,total}:{color:string;value:number;total:number}) {
  return <span className="bar"><span style={{width:fraction(value,total)+'%',background:color}}/></span>
}
export function Spark({values,color}:{values:number[];color:string}) {
  const id = useId()
  const max=Math.max(...values),min=Math.min(...values)
  const points = values.map((v,i)=> (i*120/(values.length-1))+','+(32-27*(v-min)/Math.max(max-min,1))).join(' ')
  return <svg aria-hidden="true" className="spark" viewBox="0 0 120 36" preserveAspectRatio="none">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".26"/><stop offset="100%" stopColor={color} stopOpacity=".01"/></linearGradient></defs>
    <polygon points={'0,36 '+points+' 120,36'} fill={'url(#'+id+')'}/>
    <polyline points={points} stroke={color} strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" fill="none"/>
  </svg>
}
export function Modal({title,icon:Icon,close,children,wide=false}:{title:string;icon:LucideIcon;close:()=>void;children:ReactNode;wide?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null), id=useId()
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-first]')?.focus()
    return ()=>dialog.close()
  },[])
  return <dialog className={'modal'+(wide?' wide':'')} ref={ref} aria-labelledby={id}
    onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="modal-frame"><div className="modal-top"><h2 id={id}><Icon/>{title}</h2><IconButton icon={X} label="Đóng" onClick={close}/></div>
      <div className="modal-body">{children}</div></div>
  </dialog>
}
export const endTime = (t:number)=>clamp(Math.round(t),0,END)
