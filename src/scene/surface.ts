import * as T from 'three'
import { aisleX, benchX, benchZ, doorName, doorX, pad } from '../core/model'
import { random } from '../core/random'
import { Kit, Library, PI, coal, steel, white, yellow } from './kit'

const width=78, depth=50
export function surfaces(lib:Library,scene:T.Scene) {
  // Three layers keep the survey grid outside the cutaway floor slab.
  const grid = new T.GridHelper(340,85,'#384459','#394556')
  grid.position.y=-1.04
  grid.material.transparent=true;grid.material.opacity=.36;grid.material.depthWrite=false
  scene.add(grid)
  const bg = lib.texture('plinth',1024,768,c=>{
    c.shadowBlur=52;c.shadowColor='#03070e';c.shadowOffsetY=28
    c.fillStyle='#080b10';c.fillRect(128,134,768,500)
    c.fillRect(128,134,768,500)
  })
  lib.plane(scene,bg,104,76,0,-1,1,true,false,true)
  const k = new Kit(lib,scene)
  k.box(0,-.57,1,78,1,50,'#384656')
  k.box(0,-.165,1,78.02,.29,50.02,'#788796')
  k.box(0,-.84,1,78.08,.12,50.08,coal)
  k.build(false)
  const rnd = random(73)
  const ground = lib.texture('floor',3120,2000,c=>{
    c.scale(40,40);c.translate(39,24)
    function slab(x:number,z:number,w:number,d:number,color:string) {
      c.fillStyle=color
      c.fillRect(x-w/2,z-d/2,w,d)
    }
    function outline(x:number,z:number,w:number,d:number,color:string,thickness=.1,dashed=false) {
      c.save()
      c.lineWidth=thickness
      c.strokeStyle=color
      if (dashed) c.setLineDash([.44,.22])
      c.strokeRect(x-w/2,z-d/2,w,d)
      c.restore()
    }
    function type(label:string,x:number,z:number,h:number,color=white) {
      c.save()
      c.font='bold '+(h*80)+'px Arial'
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=color
      c.scale(1/80,1/80)
      c.fillText(label,80*x,80*z)
      c.restore()
    }
    function hatch(x:number,z:number,w:number,d:number,space:number,color:string) {
      c.save()
      c.beginPath();c.rect(x-w/2,z-d/2,w,d);c.clip()
      c.strokeStyle=color;c.lineWidth=space*.44
      for(let i=-w/2-d;i<=w/2;i+=space){
        c.beginPath();c.moveTo(x+i,z+d/2);c.lineTo(x+i+d,z-d/2);c.stroke()
      }
      c.restore()
    }
    function arrow(x:number,z:number,angle:number,size=1,color='#d4dee7') {
      c.save(); c.translate(x,z);c.rotate(angle);c.scale(size,size);c.fillStyle=color
      c.beginPath();c.moveTo(-1,-.13);c.lineTo(.2,-.13);c.lineTo(.2,-.52);c.lineTo(1,0)
      c.lineTo(.2,.52);c.lineTo(.2,.13);c.lineTo(-1,.13);c.closePath();c.fill(); c.restore()
    }
    function shadow(x:number,z:number,w:number,d:number,blur=16) {
      c.save()
      c.shadowColor='rgba(21,31,43,.72)'
      c.shadowBlur=blur
      slab(x,z,w,d,'rgba(33,44,57,.6)')
      c.restore()
    }
    // Concrete, expansion joints and receiving bays
    slab(0,1,width,depth,'#a6b1bf')
    slab(-30,-5,16,31,'#8f9eae')
    slab(26,-12,21,19,'#90a3b1')
    slab(26,4.5,21,11,'#889baa')
    for(let x=-39; x<39; x+=3) {
      slab(x,-6.5,.025,35,'#7b889a')
      for(let z=-24;z<11;z+=3) slab(x+1.5,z+1.5,3,3,'rgba(215,229,241,'+rnd()*.13+')')
    }
    for(let z=-24;z<11;z+=3) slab(0,z,78,.025,'#7b889a')
    for (let i=0;i<5600;i++) {
      slab(rnd()*78-39,rnd()*35-24,.03+rnd()*.09,.03,'rgba(29,41,60,.14)')
    }
    slab(0,-22.2,78,3.3,'#8695a4')
    slab(0,-20.7,76,.14,yellow)
    for(let i=0;i<=8;i++){
      const x=aisleX(i)-2.125
      for(const z of [-15.38,-3.45]){
        outline(x,z,2.26,9.85,'#ffda68',.12)
        shadow(x,z,2,9.6,32)
      }
      if(i<8){
        type(pad(i+1),aisleX(i),2.2,1.1,'#f4f6df')
        arrow(aisleX(i),-9.4,-PI/2,.52,'#e4eced')
      }
    }
    // Two directions for material handling and a separate pedestrian strip
    for (const z of [2.86,4.6,5.1,7.9]) slab(-3.5,z,37,.115,'#ffda66')
    for (let x=-19; x<15; x+=5.2) arrow(x,3.75,0,.72,'#fff4ca')
    for (const x of [-36.7,-32.6,-28.5,-24.4]){
      for(const z of [-16.65,-10.8,-4.9]){
        outline(x,z,3.5,4.5,'#f7efda',.09)
        shadow(x,z,2.6,3.9,20)
      }
    }
    slab(-30,-1.95,15,.13,yellow)
    for (const x of [-37.3,-31.3,-25.3,-21.9,15.5,21.9,29,36.6]){
      slab(x,5,.13,9.9,'#ffda55')
    }
    for(const x of [-34.3,-28.25,-23.5,18.6,25.5,32.85]){
      arrow(x,7.45,x<0?-PI/2:PI/2,1.1)
      outline(x,4.9,x===-23.5?2.4:4.6,7.4,'#cedce5',.09,true)
    }
    for(let i=0;i<8;i++) {
      const x=benchX(i), z=benchZ(i)
      outline(x,z,5,3.65,'#e2ebec',.105)
      shadow(x,z,2.8,1.45)
    }
    for (const x of [-22.04,14.86,36.8]) {
      for (const a of [-.92,.93]) slab(x+a,-10,.13,21,'#ffce47')
      for (const z of [-18,-12,-6,-1]) arrow(x,z,PI/2,.65)
    }
    for(const x of [-22.04,14.86])for(let j=0;j<9;j++) slab(x,1.4+j*.5,1.8,.26,white)
    shadow(0,-23.65,78,.4,60)
    shadow(-38.6,-6.3,.5,34,54)
    shadow(38.6,-6.3,.5,34,54)
    // Apron and yard
    slab(0,18.5,78,15,'#485767')
    for (let i=0;i<5400;i++) slab(rnd()*78-39,11+rnd()*15,.04+rnd()*.06,.04,'rgba(218,230,243,.11)')
    slab(0,11.25,78,.55,'#697788')
    slab(0,22.1,78,.11,'#afbcca')
    slab(0,25.55,78,.12,'#d3dee4')
    for (let x=-38; x<39; x+=2.7) slab(x,23.85,1.38,.095,'#eee8d7')
    for (let x=-33; x<37; x+=11) {
      arrow(x,22.96,0,.91)
      arrow(x,24.7,PI,.91)
    }
    for(let i=0;i<6;i++){
      const x=doorX(i)
      outline(x,16.52,4.9,9.66,'#d6dfdf',.12)
      for (const s of [-1,1]) {
        hatch(x+s*2.96,16.42,.88,9.65,.95,'#eeb744')
        slab(x+s*2.46,16.47,.13,9.66,'#e9ba45')
      }
      type(doorName(i),x,20.57,1.18,'#edf2f7')
      shadow(x,11.6,3.7,.55,42)
    }
    for(let i=0;i<8;i++){
      const x=-11.1+i*3.16
      outline(x,14.24,3.14,5.56,'#bdceda',.1)
      type('P'+(i+1),x,16.16,.82,'#b1c3d2')
    }
    for (const x of [-14.2,13.15]){
      for (let z=11.6;z<22;z+=.58) slab(x,z,1.9,.33,'#dddfdd')
    }
    hatch(-.1,19.5,23.7,3.2,1.7,'#937f55')
    outline(-.1,19.5,23.7,3.2,'#dba347')
    slab(0,19.5,12,2.8,'#485767')
    type('KEEP CLEAR',0,19.56,1.42,'#f7c967')
    outline(0,1,77.92,49.92,steel,.13)
  })
  lib.plane(scene,ground,78,50,0,0,1,true,true)
}
