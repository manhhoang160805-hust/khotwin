import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { clamp, type Layer, type Selection, type Shift, type View } from '../core/model'
import { Library } from './kit'
import { facility } from './building'
import { actors, spots, zones } from './actors'
import { surfaces } from './surface'

type Frame = {shift:Shift; t:number; layer:Layer; selection:Selection|null}
const presets = {
  // Target X, Y, Z, azimuth, height angle, width, height
  overview: [0,4.52,1,.375,.638,97,58.4],
  storage: [-3.7,2.58,-8.3,.26,.814,47,33],
  receiving: [-29.6,2.1,-3.6,-.42,.778,38,32],
  pack: [26,1.66,-11,-.4,.747,32,23],
  shipping:[25.3,1.98,7.1,.48,.685,35,24],
  yard:[0,1.93,16.77,.114, .572,85,27],
} satisfies Record<View,number[]>

export function mountScene(host:HTMLElement, read:()=>Frame, select:(s:Selection)=>void, onLost:()=>void) {
  const scene=new T.Scene()
  const lib=new Library()
  const renderer = new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  const canvas=renderer.domElement
  canvas.setAttribute('aria-label','Mô hình kho 3D. Kéo để xoay, lăn để thu phóng, nhấp để tra cứu.')
  canvas.setAttribute('role','img')
  host.prepend(canvas)
  renderer.setPixelRatio(clamp(devicePixelRatio || 1,1.24,1.8))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  const camera = new T.OrthographicCamera(-50,50,30,-30,.1,500)
  const controls = new OrbitControls(camera,canvas)
  controls.minZoom=.58;controls.maxZoom=7.2
  controls.maxPolarAngle=Math.PI*.449
  controls.minPolarAngle=.015
  controls.maxTargetRadius=46
  controls.zoomSpeed=1
  controls.rotateSpeed=.72
  controls.screenSpacePanning=false
  controls.enableDamping=false
  controls.cursorStyle='auto'
  const sky=new T.HemisphereLight(0xf7faff,0xa7b9d6,1.85)
  scene.add(sky)
  const key=new T.DirectionalLight(0xfff1d8,2.24)
  key.position.set(-27,55,26)
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  const sc=key.shadow.camera
  sc.top=51;sc.bottom=-51;sc.left=-51;sc.right=51;sc.near=1;sc.far=152
  sc.updateProjectionMatrix()
  key.shadow.bias=-.00022;key.shadow.normalBias=.035;key.shadow.radius=2.4
  scene.add(key)
  const edge=new T.DirectionalLight(0xb3d8ff,1.1)
  edge.position.set(22,20,-24)
  scene.add(edge)
  surfaces(lib,scene)
  const racks=facility(lib,scene)
  const people=actors(lib,scene,racks)
  const labels=zones.map(id=>host.querySelector<HTMLElement>('[data-zone="'+id+'"]')!)
  const compass=host.querySelector<HTMLElement>('.north')
  const tooltip=host.querySelector<HTMLElement>('.hover-name')!
  const direction=new T.Vector3(), pixel=new T.Vector3()
  let width=1,height=1,active:View='overview',flat=false, invalid=true
  let transition:{start:number;from:T.Vector3;to:T.Vector3;fromPos:T.Vector3;toPos:T.Vector3;zoom:number;newZoom:number}|null=null
  const request=()=>{invalid=true}
  const stop=()=>{transition=null;tooltip.hidden=true}
  controls.addEventListener('change',request)
  controls.addEventListener('start',stop)
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
  function fit(view:View,top=false,immediate=false) {
    active=view;flat=top
    controls.enableRotate=!top
    controls.mouseButtons.LEFT=top ? T.MOUSE.PAN : T.MOUSE.ROTATE
    controls.touches.ONE=top ? T.TOUCH.PAN : T.TOUCH.ROTATE
    const [x,y,z,yaw,pitch,w,h]=presets[view]
    const a=top?0:yaw,b=top?1.554:pitch
    const v=new T.Vector3(x,top?0:y,z+(top?-.75:0))
    const pos=new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(145).add(v)
    const sceneHeight=top && view==='overview'?59:h
    const neededW=top && view==='overview'?84:w
    const newZoom = 60 / Math.max(sceneHeight,neededW*height/width)
    controls.minZoom=Math.min(newZoom*.62,.62)
    if(immediate || reduceMotion.matches) {
      transition=null
      controls.target.copy(v);camera.position.copy(pos);camera.zoom=newZoom
      camera.updateProjectionMatrix();controls.update()
    } else {
      transition={start:performance.now(),from:controls.target.clone(),to:v,
        fromPos:camera.position.clone(),toPos:pos,zoom:camera.zoom,newZoom}
    }
    request()
  }
  function resize(){
    if(!host.clientWidth || !host.clientHeight) return
    width=host.clientWidth
    height=host.clientHeight
    renderer.setSize(width,height,false)
    camera.left=-30*width/height;camera.right=-camera.left
    camera.updateProjectionMatrix()
    fit(active,flat,true)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(host)
  resize()
  let lastHeat=false, frame=0,alive=true
  const project=()=>{
    camera.getWorldDirection(direction)
    if (compass) compass.style.transform='rotate('+(-Math.atan2(-direction.x,-direction.z))+'rad)'
    const rects: [number,number][] = []
    for (let i=0;i<labels.length;i++){
      const tag = labels[i],zone=zones[i]
      const [x,y,z]=spots[zone]
      pixel.set(x,zone==='storage' && lastHeat ? .32 : y,z).project(camera)
      const px=(pixel.x+1)*width*.5,py=(1-pixel.y)*height*.5
      const tiny=width<550
      const overlaps=rects.some(([cx,cy])=>Math.abs(cx-px)<(tiny?72:104) && Math.abs(cy-py)<(tiny?31:46))
      tag.hidden=px<46 || px>width-46 || py<(tiny?69:100) || py>height-8 || overlaps ||
        (active!=='overview' && zone!==active)
      if (!tag.hidden) {
        rects.push([px,py])
        tag.style.transform='translate3d('+Math.round(px)+'px,'+Math.round(py)+'px,0)'
      }
    }
  }
  function animate(now:number){
    if(!alive)return
    frame=requestAnimationFrame(animate)
    if(!host.clientWidth || document.hidden) return
    const {shift,t,layer,selection}=read()
    const isHeat=layer!=='none'
    if(lastHeat!==isHeat){lastHeat=isHeat;renderer.shadowMap.needsUpdate=true;request()}
    if(transition) {
      const r=clamp((now-transition.start)/530,0,1), s=r*r*(3-2*r)
      controls.target.lerpVectors(transition.from,transition.to,s)
      camera.position.lerpVectors(transition.fromPos,transition.toPos,s)
      camera.zoom=T.MathUtils.lerp(transition.zoom,transition.newZoom,s)
      camera.updateProjectionMatrix()
      controls.update()
      if (r===1)transition=null
      request()
    }
    const moved=people.update(shift,t,layer,selection)
    if (invalid || moved) {
      renderer.render(scene,camera)
      if (invalid)project()
      invalid=false
    }
  }
  frame=requestAnimationFrame(animate)
  const ray=new T.Raycaster()
  const at=(e:PointerEvent)=>{
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/width*2-1,1-2*(e.clientY-rect.top)/height),camera)
    return people.hit(ray.ray)
  }
  let startX=0, startY=0
  function down(e:PointerEvent) {startX=e.clientX;startY=e.clientY;tooltip.hidden=true}
  function up(e:PointerEvent) {
    if(e.button!==0 || Math.hypot(e.clientX-startX,e.clientY-startY)>5) return
    const s=at(e)
    if (s)select(s)
  }
  function move(e:PointerEvent) {
    if(e.buttons || e.pointerType==='touch' || transition) {tooltip.hidden=true;return}
    const item=at(e)
    const show=item && item.kind!=='zone'
    canvas.style.cursor=show?'pointer':'grab'
    tooltip.hidden=!show
    if(show){
      tooltip.textContent=people.describe(ray.ray,item)
      tooltip.style.left=clamp(e.offsetX+14,4,width-tooltip.offsetWidth-5)+'px'
      tooltip.style.top=clamp(e.offsetY-40,4,height-42)+'px'
    }
  }
  function hide(){tooltip.hidden=true}
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointerup',up)
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerleave',hide)
  canvas.addEventListener('webglcontextlost',onLost)
  return {
    fit,
    zoom(factor:number){
      stop()
      camera.zoom=clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom)
      camera.updateProjectionMatrix();controls.update();request()
    },
    dispose(){
      alive=false;cancelAnimationFrame(frame)
      observer.disconnect();controls.dispose()
      canvas.removeEventListener('webglcontextlost',onLost)
      canvas.removeEventListener('pointerdown',down)
      canvas.removeEventListener('pointerup',up)
      canvas.removeEventListener('pointermove',move)
      canvas.removeEventListener('pointerleave',hide)
      lib.free(scene)
      renderer.dispose();renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
