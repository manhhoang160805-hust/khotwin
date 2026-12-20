import * as T from 'three'
import { aisleX, benchX, benchZ, doorName, doorX, pad } from '../core/model'
import { random } from '../core/random'
import { Library, Kit, PI, blue, navy, white, coal, steel, glass, orange, yellow,
  silver, rubber, carton, pallet, cone, bollard } from './kit'

const kraft = ['#bb7a3f','#cd9359','#ecbc7d','#dba366','#d18b46','#e1ab68','#b68151']
const bins = ['#478bcd','#76acdb','#d49142','#f4efdb','#55a7a8','#e97643']

function walls(k:Kit) {
  const {lib,node} = k
  const wall = '#b8c6d1', frame = '#597085'
  k.box(0,3.53,-23.62,77.8,7.1,.42,wall)
  k.box(0,.66,-23.32,77.7,1.3,.19,'#51657c')
  k.box(0,1.45,-23.31,77.7,.19,.19,yellow)
  k.box(0,6.98,-23.57,78,.26,.73,steel)
  k.box(0,6.48,-23.28,77.9,.62,.12,blue)
  for(let n=0;n<13;n++) {
    const x=-36+n*6
    k.box(x,5.04,-23.35,5.54,1.93,.12,steel)
    k.box(x,5.03,-23.26,5.28,1.63,.13,'#75a8bf')
    k.box(x,5.61,-23.18,5.18,.35,.05,'#afd8e4')
    for(let j=-1;j<=1;j++) k.box(x+j*1.36,5.05,-23.15,.11,1.77,.12,frame)
    for (let j=0;j<8;j++) k.box(x-2.66+j*.72,2.72,-23.33,.04,2.43,.08,'#9dafbf')
  }
  for(let i=0;i<=13;i++) {
    const x=-38.66+i*5.95
    k.box(x,3.57,-23.14,.33,7.14,.46,steel)
    k.box(x,.74,-23.06,.49,1.48,.52,yellow)
    k.box(x,.9,-23.03,.5,.22,.55,coal)
    if(i%2===0) {
      k.box(x,6.15,-22.77,.14,.15,1.1,coal)
      k.box(x,6.17,-22.14,1.64,.18,.45,white)
    }
  }
  for(const side of [-1,1]){
    const x=38.59*side
    const high = side===-1 ? 4.15 : 1.3
    k.box(x,high/2,-6.22,.38,high,34,wall)
    k.box(x,high,-6.22,.58,.18,34.3,steel)
    k.box(x,.53,-6.22,.46,1.03,34.06,blue)
    k.box(x,1.1,-6.22,.48,.14,34.06,yellow)
    for(let n=0;n<8;n++){
      const z=-22.7+n*4.7
      k.box(x,high/2,z,.58,high+.18,.29,frame)
      k.box(x-side*.12,.65,z,.59,1.24,.35,yellow)
    }
  }
  for(const x of [-30,0,26]){
    k.box(x,3.47,-22.93,8.95,2.4,.25,navy)
    lib.sign(node,x===0?'HN • 01':x<0?'NHẬN HÀNG':'ĐÓNG GÓI',x,3.47,-22.79,8.67,2.17,navy)
    k.box(x-4.14,3.47,-22.72,.4,2.33,.1,yellow)
  }
  // Dock face. Cut down the front wall to keep a clear sight line into the warehouse.
  for (let i=0;i<6;i++){
    const x=doorX(i)
    for(const side of [-1,1]){
      const p=x+side*2.13
      k.box(p,1.64,10.98,.52,3.25,.6,steel)
      k.box(p,1.6,11.32,.38,3.15,.14,rubber)
      k.box(p,.66,11.42,.3,1.32,.14,yellow)
      k.box(p,.74,11.5,.31,.25,.07,coal)
      bollard(k,p,10.18)
    }
    k.box(x,3.39,10.98,4.84,.55,.66,steel)
    k.box(x,3.37,11.42,4.6,.37,.26,'#32629f')
    k.box(x,3.6,11.15,5,.11,1.28,silver)
    k.box(x,3.22,10.72,4,.13,.22,white)
    k.box(x,.14,10.92,3.82,.25,1.4,'#55657b')
    k.box(x+2.07,2.45,11.51,.17,.52,.12,'#43dd7f')
    lib.sign(node,doorName(i),x,3.64,11.71,2.1,.96,navy)
    cone(k,x-2.88,12.3)
    cone(k,x+2.89,20.89)
  }
  k.box(-.15,1.12,10.87,31,2.24,.48,'#b4c4d3')
  k.box(-.15,.4,11.17,31,.8,.21,blue)
  k.box(-.15,2.21,10.88,31.16,.18,.78,steel)
  for(let x=-15;x<16;x+=3){
    k.box(x,1.1,11.11,.17,2.2,.26,'#7187a2')
    if(x!==0) k.box(x+(x<0?1.45:-1.45),1.47,11.139,2.52,.82,.11,glass)
  }
  lib.sign(node,'KHOTWIN    /    HN-01',-.1,1.35,11.36,10.7,1.59,navy)
}

function shelving(k:Kit) {
  const rand=random(117)
  const beam='#fd862b', upright='#265da7'
  // Two banks. Every aisle is passable end to end with a cross aisle in the middle.
  for(let i=0;i<9;i++) {
    const x=aisleX(i)-2.125
    for(let bank=0;bank<2;bank++) {
      const z0=-20.09+bank*11.92
      for(let bay=0;bay<=4;bay++) {
        const z=z0+2.38*bay
        for (const s of [-1,1]){
          k.box(x+s*.855,2.63,z,.145,5.26,.155,upright)
          k.box(x+s*.855,.25,z,.19,.5,.21,yellow)
        }
        if(bay===4 || bay===0) {
          for(let j=0;j<4;j++){
            k.bar([x-.82,.18+j*1.25,z],[x+.82,1.38+j*1.25,z],.077,upright)
            k.bar([x+.82,.18+j*1.25,z],[x-.82,1.38+j*1.25,z],.068,upright)
          }
        }
        if (bay===4) continue
        for(let tier=0;tier<4;tier++) {
          const y=.22+tier*1.27
          const center=z+1.19
          k.box(x,y-.087,center,1.72,.117,2.34,tier%2?'#8693a0':'#76889b')
          if(rand()<.12 && tier!==3) continue
          const count=rand()<.31?1:2
          for(let q=0;q<count;q++){
            const d=2.1/count
            const zz=z+1.19+(q-(count-1)*.5)*(d+.05)
            if(rand() < .06) continue
            const colored = rand() < .16
            const color = colored ? bins[Math.floor(rand()*bins.length)] : kraft[Math.floor(rand()*kraft.length)]
            const h=(tier===3?.43:.62)+rand()*.43
            k.box(x,y+.043,zz,1.57,.087,d,'#aa7745')
            if (count===1 && rand()<.48) {
              for (let j=0;j<3;j++) carton(k,x,y+.09,zz+(j-1)*.69,1.41,h*(.85+rand()*.15),.65,color,tier===3)
            } else {
              carton(k,x,y+.09,zz,1.36+rand()*.14,h,d-.065,color,tier===3 || bay===3 || i===8)
              if(tier!==3 && bay!==3) k.box(x+.75,y+.55,zz,.023,.23,.37,'#f1e5c8')
            }
          }
        }
      }
      for(let tier=0;tier<4;tier++){
        const y=.14+tier*1.27
        for (const side of [-1,1]) k.box(x+side*.835,y,z0+4.76,.13,.148,9.6,beam)
        k.box(x,y,z0+9.58,1.84,.117,.125,beam)
      }
      if (i<8) {
        k.box(x,4.52,z0+9.64,1.72,.94,.13,navy)
        k.lib.sign(k.node,'A'+pad(i+1),x,4.52,z0+9.724,1.66,.89,navy,white)
      }
      k.box(x,.23,z0+9.78,2.1,.43,.19,yellow)
      for(let a=-.66;a<1;a+=.65) k.box(x+a,.23,z0+9.89,.17,.39,.035,coal,0,0,-.32)
    }
  }
}

function incoming(k:Kit) {
  const r = random(53)
  for (const x of [-36.7,-32.6,-28.5,-24.4]){
    for(const z of [-16.65,-10.8,-4.9]){
      const dense=r()>.24
      for(let j=0;j<2;j++) for(let m=0;m<2;m++){
        const px=x+(j-.5)*1.61, pz=z+(m-.5)*1.93
        pallet(k,px,pz,1.52,1.82)
        const layers = dense ? 2+Math.floor(r()*2) : 1
        for(let n=0;n<layers;n++){
          const c=r()>.85 ? bins[Math.floor(r()*3)] : kraft[Math.floor(r()*kraft.length)]
          const y=.205+n*.73
          for(const s of [-1,1])carton(k,px,y,pz+s*.44,1.43,.706,.84,c,n===layers-1)
          if(n===0) k.box(px,y+.51,pz,1.46,.108,1.79,'#d4d2c5')
        }
      }
    }
  }
  for(const x of [-35.2,-33.48,-25.2,-23.4]) {
    for(const z of [1.6,3.35]){
      pallet(k,x,z)
      carton(k,x,.205,z,1.34,1,1.28,'#c3864a')
      carton(k,x,.205+1.02,z,1.29,.71,1.19,'#dfaa72')
    }
  }
  for(const x of [-33.2,-26,-18.8]) {
    for(const s of [-1,1]) bollard(k,x+s*1.84,8.4)
  }
}

function conveyor(k:Kit,x:number,z:number,length:number,alongX=false,h=.86) {
  const box=(a:number,b:number,y:number,w:number,d:number,hh:number,color:string)=>
    k.box(x+(alongX?b:a),y,z+(alongX?a:b),alongX?d:w,hh,alongX?w:d,color)
  box(0,0,h-.12,1.22,length,.25,coal)
  box(0,0,h,.99,length,.025,'#647585')
  for(let b=.12-length*.5;b<length/2;b+=.25)box(0,b,h+.027,1,.05,.04,'#8b9cab')
  for(const a of [-.59,.59]){
    box(a,0,h+.055,.099,length,.16,blue)
    box(a,0,h+.16,.093,length,.08,silver)
    for(let b=.18-length/2;b<length/2;b+=2.6) box(a,b,h/2,.095,.1,h,steel)
  }
}
function packing(k:Kit) {
  conveyor(k,3.82,7.07,46.2,true)
  conveyor(k,26,-6.06,25.06)
  conveyor(k,19.25,-11.4,16.4)
  conveyor(k,32.75,-11.4,16.4)
  conveyor(k,26,-19.4,14.55,true)
  conveyor(k,24.1,-2.31,10.98,true)
  conveyor(k,33.1,-1.15,5.03,true)
  for(const x of [18.94,22.49,29.31,32.99]) conveyor(k,x,2.25,7.15)
  for(let i=0;i<8;i++){
    const x=benchX(i),z=benchZ(i)
    k.box(x,.95,z,3.3,.16,1.56,'#eef3f0')
    k.box(x,.72,z,3.13,.26,1.48,blue)
    for(const a of [-1,1]){
      for(const b of [-1,1]) k.box(x+a*1.45,.43,z+b*.61,.13,.86,.12,coal)
      k.box(x+a*1.46,1.66,z-.67,.11,1.7,.11,steel)
    }
    k.box(x,2.45,z-.67,3.09,.16,.25,navy)
    k.box(x,2.33,z-.63,2.87,.058,.22,'#edffff')
    k.box(x-.92,1.29,z-.38,.12,.57,.16,rubber)
    k.box(x-.92,1.69,z-.33,1.02,.76,.13,coal)
    k.box(x-.92,1.69,z-.26,.88,.6,.03,'#46b5d7')
    for(let j=0;j<3;j++) k.box(x-.91,1.53+j*.145,z-.229,.61,.056,.022,'#b9e4f1')
    k.box(x-.85,1.054,z+.32,.95,.069,.38,steel)
    k.box(x+1.09,1.22,z-.33,.68,.39,.72,'#e7ebef')
    k.box(x+1.09,1.3,z+.056,.52,.07,.07,rubber)
    carton(k,x+.23,1.039,z+.12,.92,.67,.79,'#dda763')
    k.lib.sign(k.node,'DG-'+pad(i+1),x+.87,2.53,z-.526,1.33,.49,navy)
    k.box(x-1.04,.021,z+1.29,.97,.038,.96,steel)
    k.box(x+1.18,.31,z+1.18,.6,.6,.65,blue)
    k.box(x+1.18,.619,z+1.18,.48,.02,.52,navy)
  }
  for(let j=0;j<7;j++){
    const x=17+j*3.15
    k.box(x,.33,-21.42,2.47,.65,1.41,blue)
    for(let i=0;i<4;i++) carton(k,x-.88+i*.59,.67,-21.42,.54,.73,1.33,i%2?'#ca9354':'#daa866')
  }
  for(const x of [17.05,20.8,24.35,27.65,31.15,34.9]){
    for (const z of [1.94,4.3]) {
      pallet(k,x,z,1.49,1.72)
      for (let j=0;j<(x===27.65?1:2);j++){
        carton(k,x,.205+j*.77,z-.4,1.27,.73,.77,'#dcad6b')
        carton(k,x,.205+j*.77,z+.4,1.27,.73,.77,'#bc8347')
      }
    }
  }
  for(let i=0;i<7;i++) {
    const x=-18.5+5.1*i
    k.box(x,1.4,7.89,.13,2.76,.15,steel)
    k.box(x,2.67,7.19,.22,.18,1.59,blue)
    k.box(x,2.52,6.61,.45,.18,.4,white)
    k.box(x,2.39,6.61,.27,.1,.21,'#1eda9c')
  }
}

function yard(k:Kit) {
  for(const i of [0,1,3,6]){
    const x=-11.1+i*3.16,z=14.19
    const color=i===0?'#f5f5ee':i===1?'#3474ac':i===3?'#d1e0e9':'#de593e'
    k.box(x,.38,z,1.78,.48,4.08,coal)
    k.box(x,.81,z,1.98,.78,4.39,color)
    k.box(x,1.32,z-.22,1.82,.65,2.73,glass)
    k.box(x,1.72,z-.26,1.92,.16,2.41,color)
    k.box(x,.69,z+2.21,1.05,.33,.05,coal)
    for(const a of [-1,1]){
      k.box(x+a*.7,.92,z+2.2,.49,.21,.035,white)
      k.box(x+a*.905,1.32,z-.14,.08,.77,.13,color)
      for(const b of [-1,1]) k.cyl(x+a*.933,.39,z+b*1.39,.76,.26,rubber,PI/2)
    }
  }
  for(const x of [-37.6,-15.55,14.45,37.7]) {
    k.cyl(x,.41,21.51,.43,.82,'#788591')
    k.cyl(x,2.82,21.51,.13,5.45,steel)
    k.box(x,5.59,21.51,2.63,.106,.11,steel)
    for(const a of [-1,1]) {
      k.box(x+a*1.31,5.6,21.51,.84,.21,.46,coal)
      k.box(x+a*1.31,5.49,21.51,.78,.05,.43,'#f5fff8')
    }
  }
  for (const x of [-37.6,-15.43,14.63,37.6]) for(let z=13;z<21;z+=2.42) cone(k,x,z)
  for(const x of [-15.35,15.35]) {
    k.box(x,1.88,9.33,2.5,3.76,2.74,'#cbdde2')
    k.box(x,2.18,9.33,2.6,1.52,2.84,glass)
    k.box(x,3.79,9.33,2.95,.27,3.11,blue)
    for (const s of [-1,1]) for(const b of [-1,1]) k.box(x+s*1.24,2.21,9.33+b*1.36,.15,1.58,.15,steel)
    k.box(x,.78,9.33,2.53,.36,2.78,orange)
  }
}
export function facility(lib: Library,scene:T.Scene) {
  const fixed=new Kit(lib,scene), racks=new Kit(lib,scene)
  walls(fixed)
  incoming(fixed)
  shelving(racks)
  packing(fixed)
  yard(fixed)
  fixed.build()
  racks.build()
  return racks.node
}
