import { aisleX, bayZ, benchX, benchZ, clamp, crossZ, depotX, depotZ, travelTime, type Order } from './model'

export type Point = [number,number]
export type Pose = { x:number; z:number; yaw:number; walking:boolean }
export function along(path: Point[], u: number): Pose {
  let total = 0
  for(let i=1;i<path.length;i++) total+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
  let toGo = clamp(u,0,1)*total
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1], dx=path[i][0]-x,dz=path[i][1]-z
    const len=Math.hypot(dx,dz)
    if ((len>0 && toGo<=len) || i===path.length-1) {
      const f=len===0?1:Math.min(1,toGo/len)
      return {x:x+dx*f,z:z+dz*f,yaw:Math.atan2(dx,dz),walking:true}
    }
    toGo-=len
  }
  return {x:path[0][0],z:path[0][1],yaw:0,walking:false}
}
export function pickerPath(p:number,o:Order):Point[] {
  const home = depotX(p), aisle=aisleX(o.aisle)
  return [[home,depotZ],[home,crossZ],[aisle,crossZ],[aisle,bayZ(o.bay)]]
}
export function pickerPose(p:number,o:Order|undefined,t:number):Pose {
  const home={x:depotX(p),z:depotZ,yaw:0,walking:false}
  if (!o || t<o.start || t>=o.picked) return home
  const path=pickerPath(p,o)
  const leg=travelTime(p,o.aisle,o.bay)
  const outward=Math.min(leg,o.scan-o.start)
  if (t<o.start+outward) return along(path,(t-o.start)/outward)
  if (t<o.scan) return {x:aisleX(o.aisle),z:bayZ(o.bay),yaw:o.bay%2?Math.PI/2:-Math.PI/2,walking:false}
  const back=Math.min(leg,o.picked-o.scan)
  if (t<o.scan+back) return along(path.reverse(),(t-o.scan)/back)
  return home
}
export function parcelPose(o:Order,t:number) {
  if (o.picked<=t && t<o.induct) {
    return along([[depotX(o.picker),7.07],[26,7.07],[26,-2.93]],(t-o.picked)/(o.induct-o.picked))
  }
  if (o.packed<=t && t<o.ready) {
    const table = o.table, x = benchX(table)<26?19.25:32.75
    const line = [18.94,22.49,29.31,32.99][o.aisle%4]
    return along([[x,benchZ(table)],[x,-2.31],[line,-2.31],[line,5.1]],(t-o.packed)/(o.ready-o.packed))
  }
  return undefined
}
