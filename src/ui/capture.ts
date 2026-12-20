import { toBlob } from 'html-to-image'
import { clock } from '../core/model'
import type { Screen } from './common'

function savePng(blob:Blob,t:number,name:string){
  const link=document.createElement('a')
  const url=URL.createObjectURL(blob)
  link.download='KhoTwin-'+name+'-'+clock(t,true).replaceAll(':','')+'.png'
  link.href=url
  document.body.append(link)
  link.click();link.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}

// Capture only our WebGL frame, keeping its transparent background for a slide.
export async function exportScene(t:number) {
  await new Promise(requestAnimationFrame)
  const canvas=document.querySelector<HTMLCanvasElement>('.canvas-wrap canvas')
  if(!canvas)throw Error('Không có mô hình WebGL đang mở.')
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob||blob.size<1000)throw Error('Không tạo được ảnh mô hình.')
  savePng(blob,t,'3D')
}

// Render only the current application view. No desktop capture, network upload or browser extension.
export async function exportView(t:number,screen:Screen) {
  await document.fonts.ready
  await new Promise(requestAnimationFrame)
  const node=document.querySelector<HTMLElement>('.app')!
  const blob=await toBlob(node,{
    backgroundColor:'#10151c',pixelRatio:Math.min(2,3600/node.clientWidth),
    type:'image/png',preferredFontFormat:'woff2',
    filter:n=>!n.hidden && !n.classList?.contains('toast') && n.tagName!=='DIALOG',
  })
  if(!blob || blob.size<10000)throw Error('Không tạo được ảnh.')
  savePng(blob,t,screen)
}
