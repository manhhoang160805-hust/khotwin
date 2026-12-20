import * as T from 'three'
import {
  aisleX, bayZ, benchX, benchZ, clamp, depotX, doorX, inService, pickerName, staffing,
  tableName, pad, slotName, zoneOf, ZONES, type Layer, type Selection, type Shift, type Zone, type Order,
} from '../core/model'
import { heat } from '../core/metrics'
import { parcelPose, pickerPath, pickerPose } from '../core/motion'
import { Library, Kit, PI, carton, yellow } from './kit'
import { forklift, lorry, worker } from './vehicles'

export const spots:Record<Zone,[number,number,number]> = {
  receiving:[-30,2.4,-8.2], storage:[-3.9,5.3,-11], pack:[26,2.48,-12.3],
  shipping:[26,1.52,5.6], yard:[-.35,.2,22.05],
}
export const zones = Object.keys(spots) as Zone[]
export function identify(s: Selection) {
  if (s.kind==='zone') return ZONES[s.id]
  if (s.kind==='table') return 'Bàn '+tableName(s.id)
  if (s.kind==='picker') return 'Nhân viên '+pickerName(s.id)
  if (s.kind==='aisle') return 'Lối A'+pad(s.id+1)
  return s.id
}
export function floorZone(x:number,z:number):Zone {
  return z>11?'yard':x< -21.6?'receiving':x<14.7?'storage':z< -2.2?'pack':'shipping'
}
export const ramp = ['#2c79dc','#06c9d7','#67d7a0','#f5d15a','#ff8237','#e93b40']
export function heatColor(r:number) {
  const t = clamp(r,0,1)*(ramp.length-1), i=Math.min(Math.floor(t),ramp.length-2)
  return new T.Color(ramp[i]).lerp(new T.Color(ramp[i+1]),t-i)
}
type Target = {item:Selection; box:T.Box3}
const size = new T.Vector3()
export function actors(lib:Library,scene:T.Scene,racks:T.Group) {
  const pickers = Array.from({length:14},()=>worker(lib,scene))
  const packers = Array.from({length:8},()=>worker(lib,scene,true))
  const vehicles = Array.from({length:6},(_,i)=>lorry(lib,scene,i))
  const lifts = [forklift(lib,scene,-29.9,.93,0),forklift(lib,scene,-25.92,6.92,PI,'#fe9222'),
    forklift(lib,scene,17.82,7.23,PI/2,yellow),forklift(lib,scene,35.4,7.46,-PI/2,'#ff952e')]
  const packages=Array.from({length:44},(_,i)=>{
    const k=new Kit(lib,scene)
    carton(k,0,0,0,.76,.56+(i%4)*.058,.79,i%3?'#dfa668':'#bf7d42')
    return k.build(false)
  })

  const heatMat = new T.MeshBasicMaterial({transparent:true,opacity:.86,depthWrite:false})
  lib.materials.add(heatMat)
  const tiles = new T.InstancedMesh(lib.geometry.box,heatMat,66)
  tiles.frustumCulled=false
  tiles.renderOrder=3
  scene.add(tiles)
  const dummy=new T.Object3D()
  const marker = new T.Mesh(new T.RingGeometry(.81,1,48),
    new T.MeshBasicMaterial({color:'#ffd063',transparent:true,depthTest:false,side:T.DoubleSide}))
  marker.rotation.x=-PI/2;marker.renderOrder=10
  scene.add(marker)
  const route=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({
    color:0x0bdbf2,dashSize:.85,gapSize:.46,transparent:true,depthTest:false,depthWrite:false,
  }))
  route.renderOrder=9
  scene.add(route)
  let routed:Order|undefined, grid:ReturnType<typeof heat>|undefined
  const targets:Target[]=[]
  const mark = new T.Vector3()
  function target(item:Selection,x:number,y:number,z:number,w:number,h:number,d:number) {
    targets.push({item,box:new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),size.set(w,h,d))})
  }
  let lastTime=-1, lastLayer:Layer='none', lastShift:Shift|undefined, prior:Selection|null=null
  function update(shift:Shift,t:number,layer:Layer,selection:Selection|null) {
    const changed = lastShift!==shift || layer!==lastLayer
    if (t===lastTime && !changed && selection===prior) return false
    const heatMode = layer!=='none'
    racks.visible=!heatMode
    tiles.visible=heatMode
    if (heatMode && (changed || Math.floor(lastTime)!==Math.floor(t))) {
      const h=heat(shift,Math.floor(t),layer)
      grid=h
      let n=0
      function tile(x:number,y:number,z:number,w:number,d:number,ratio:number) {
        dummy.position.set(x,y,z)
        dummy.scale.set(w,.08,d)
        dummy.updateMatrix()
        tiles.setMatrixAt(n,dummy.matrix)
        tiles.setColorAt(n,ratio>0?heatColor(ratio):new T.Color('#354761'))
        n++
      }
      for (const c of h.cells) tile(aisleX(c.aisle),.098,bayZ(c.bay),4.09,2.23,c.value/(h.max||1))
      if (layer==='wait') {
        tile(26,.12,-10.9,19.5,17.7,h.packAvg/(h.max||1))
        tile(26,.12,4.2,19.5,10,h.shipAvg/(h.max||1))
      }
      tiles.count=n
      tiles.instanceMatrix.needsUpdate=true
      if (tiles.instanceColor) tiles.instanceColor.needsUpdate=true
    }
    lastShift=shift; lastLayer=layer; lastTime=t; prior=selection
    targets.length=0
    const crew=staffing(shift,t)
    for (let i=0;i<pickers.length;i++){
      const {body,legs}=pickers[i]
      body.visible=i<crew.pickers
      if (!body.visible) continue
      const task = inService(shift.tasks[i],t,'start','picked')
      if(shift.logged&&!task){body.visible=false;continue}
      const pos=pickerPose(i,task,t)
      body.position.set(pos.x,.025,pos.z)
      body.rotation.y=pos.yaw
      const walk=pos.walking?Math.sin(t*7.5+i)*.49:0
      legs[0].rotation.x=walk;legs[1].rotation.x=-walk
      target({kind:'picker',id:i},pos.x,1.15,pos.z,1.32,2.3,1.45)
    }
    for(let i=0;i<packers.length;i++){
      const body=packers[i].body
      body.visible=i<crew.tables
      const active=body.visible && inService(shift.batches[i],t,'packing','packed')
      if(shift.logged&&!active){body.visible=false;continue}
      body.position.set(benchX(i)-.24,.055,benchZ(i)+1.27)
      body.rotation.y=PI+(active ? Math.sin(t*.84+i)*.25 : -.45)
      if(body.visible)target({kind:'table',id:i},benchX(i),1.3,benchZ(i)+.43,3.66,2.7,3.11)
    }
    for (let d=0;d<vehicles.length;d++){
      const v = shift.trucks.find(v=>v.door===d && v.dock<=t && t<v.leave)
        ?? shift.trucks.find(v=>v.door===d && v.gate<=t && t<v.dock)
      const car=vehicles[d]
      car.visible=!!v
      if(!v) continue
      const pull = t<v.dock ? (Number.isFinite(v.dock) ? (v.dock-t)/(v.dock-v.gate) : 1) : 0
      car.position.set(doorX(d),.015,11.53+3.64*pull*pull*(3-2*pull))
      target({kind:'truck',id:v.id},car.position.x,1.97,car.position.z+5.04,3.3,4.05,10.37)
    }
    lifts.forEach((lift,i)=>{
      const active = i<2 ? vehicles.slice(0,3).some(v=>v.visible) : vehicles.slice(3).some(v=>v.visible)
      lift.position.y=active ? .19+.72*(.5+.5*Math.sin(t*.34+3*i)) : .14
    })
    let pn=0
    for(const o of shift.orders){
      if(o.at>t || pn===packages.length) break
      const pos=parcelPose(o,t)
      if (!pos) continue
      const piece=packages[pn++]
      piece.visible=true
      piece.position.set(pos.x,.92,pos.z)
      piece.rotation.y=pos.yaw
      target({kind:'order',id:o.id},pos.x,1.31,pos.z,1.14,1.03,1.11)
    }
    for(let j=pn;j<packages.length;j++)packages[j].visible=false
    marker.visible=false
    const job=selection?.kind==='order'?shift.orderById.get(selection.id):
      selection?.kind==='picker'?inService(shift.tasks[selection.id],t,'start','picked'):undefined
    route.visible=!!job && job.start<=t && t<job.picked
    if (job && route.visible && job!==routed) {
      routed=job
      route.geometry.setFromPoints(pickerPath(job.picker,job).map(([x,z])=>new T.Vector3(x,.25,z)))
      route.geometry.computeBoundingSphere()
      route.computeLineDistances()
    }
    if (selection) {
      const sel=selection
      let scale=1.15
      const match=targets.find(r=>r.item.kind===sel.kind && r.item.id===sel.id)
      if(match){
        match.box.getCenter(mark)
        scale=sel.kind==='truck'?2.39:sel.kind==='table'?2:1.08
      } else if(sel.kind==='zone'){
        mark.set(...spots[sel.id])
        scale=2.72
      } else if(sel.kind==='aisle'){
        mark.set(aisleX(sel.id),0,-9.81)
      } else if(sel.kind==='order'){
        const o=shift.orderById.get(sel.id)
        if (o && t>=o.at && t<o.shipped) {
          if (t<o.start) mark.set(aisleX(o.aisle),0,bayZ(o.bay))
          else if(t<o.picked) mark.copy(pickers[o.picker].body.position)
          else if(t>=o.packing && t<o.packed) mark.copy(packers[o.table].body.position)
          else mark.set(...spots[zoneOf(o,t)])
        } else scale=0
      } else scale=0
      marker.visible=scale>0
      marker.scale.setScalar(scale)
      marker.position.set(mark.x,.18,mark.z)
    }
    return true
  }
  const point=new T.Vector3()
  const plane=new T.Plane(new T.Vector3(0,1,0),0)
  function hit(ray:T.Ray):Selection | null {
    let near=Infinity, selected:Selection|null=null
    for(const entry of targets) if(ray.intersectBox(entry.box,point)){
      const distance=ray.origin.distanceToSquared(point)
      if(distance<near){near=distance;selected=entry.item}
    }
    if (selected) return selected
    if(!ray.intersectPlane(plane,point)) return null
    const {x,z}=point
    if(x< -39 || x>39 || z< -24 || z>26) return null
    if(x> -20.7 && x<13.35 && z> -20 && z<2.5) return {kind:'aisle',id:clamp(Math.round((x-depotX(0))/4.25),0,7)}
    return {kind:'zone',id:floorZone(x,z)}
  }
  function describe(ray:T.Ray,item:Selection) {
    if(item.kind!=='aisle'||!grid||lastLayer==='none'||!ray.intersectPlane(plane,point))return identify(item)
    const cell=grid.cells.find(c=>c.aisle===item.id&&Math.abs(bayZ(c.bay)-point.z)<1.18)
    if(!cell)return identify(item)
    const result=lastLayer==='wait' ? (!cell.arrivals?'Chưa có đơn':cell.value.toFixed(1).replace('.',',')+' phút chờ / đơn')
      :cell.value+(lastLayer==='pick'?' lượt quét':' lượt qua')
    return slotName(cell.aisle,cell.bay)+' · '+result
  }
  return {update, hit, describe}
}
