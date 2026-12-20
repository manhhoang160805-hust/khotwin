import * as T from 'three'
import { Kit, Library, PI, blue, coal, glass, navy, rubber, silver, steel, white, yellow, carton, pallet } from './kit'

// Door-local coordinates. Z=0 is the rear of the trailer, the cab points toward the apron.
export function lorry(lib: Library, scene:T.Object3D, door:number) {
  const k = new Kit(lib,scene)
  const body = ['#eef4f6','#357fc6','#f4f6f9','#f4f8fa','#3774b3','#f2f5fa'][door]
  const accent = ['#327bcc','#eef5fc','#e39424','#2769ad','#f9bf47','#26a5a5'][door]
  const cab = ['#266eb7','#f7f7f0','#ef9933','#e85c37','#fff6e8','#218585'][door]
  lib.footprint(k.node,0,5,5.21,14)
  k.box(0,.72,4.68,2.45,.46,9.35,rubber)
  k.box(0,1.04,3.57,2.95,.31,7.13,steel)
  k.box(0,2.49,3.57,2.97,2.84,7.09,body)
  k.box(0,3.91,3.57,3,.115,7.18,white)
  for (const z of [.22,6.87]) k.box(0,4.011,z,3,.096,.15,silver)
  for(let i=0;i<13;i++) k.box(0,3.984,.4+i*.52,2.86,.036,.07,door%2? '#d0dcea':'#dbe3eb')
  for(const side of [-1,1]) {
    const x = side*1.493
    for (let f=0;f<17;f++) k.box(x,2.52,.25+f*.41,.063,2.67,.063,body)
    k.box(x,1.38,3.54,.107,.25,7.05,accent)
    k.box(x,3.78,3.54,.101,.13,7.12,silver)
    k.box(x,2.55,3.44,.104,.54,4.29,accent)
    for(const f of [.28,6.85]) k.box(x,2.38,f,.1,2.93,.095,silver)
    for(let f=0;f<10;f++) k.box(x,1.071,.3+f*.69,.12,.091,.49,f%2?white:'#ec5033')
    k.box(side*1.04,.69,4.56,.55,.58,2.66,silver)
    k.box(side*1.15,.78,6.57,.59,.36,.95,rubber)
    k.box(side*1.29,1.02,8.91,.37,.31,1.41,silver)
    for(const z of [.94,2.19,7.1,9.01]){
      k.cyl(side*1.27,.581,z,1.15,.51,rubber,PI/2)
      k.cyl(side*1.535,.582,z,.69,.12,silver,PI/2)
      k.cyl(side*1.615,.582,z,.37,.062,steel,PI/2)
    }
  }
  k.box(0,1.5,8.54,2.84,1.47,2.75,cab)
  k.box(0,2.65,8.58,2.76,1.05,2.53,glass)
  k.box(0,3.2,8.57,2.89,.23,2.66,cab)
  k.box(0,3.5,8.09,2.63,.58,1.38,cab)
  k.box(0,3.41,8.92,2.66,.36,.92,cab,0,.39)
  k.box(0,2.71,9.871,2.42,.75,.04,'#41617a')
  k.box(0,2.99,9.906,2.53,.16,.056,'#7193a7')
  k.box(0,1.49,9.935,1.67,1.09,.105,coal)
  for (let i=0;i<5;i++) k.box(0,1.1+i*.159,10.02,1.55,.057,.083,'#6b8090')
  k.box(0,.72,9.953,2.92,.35,.32,steel)
  k.box(0,.75,10.124,.75,.196,.04,yellow)
  for(const s of [-1,1]){
    k.box(s*1.146,1.2,9.967,.54,.26,.14,'#fff9d1')
    k.box(s*1.359,2.69,7.88,.14,.97,1.15,cab)
    k.box(s*1.343,2.68,9.779,.17,1.02,.16,cab)
    k.box(s*1.49,2.53,9.39,.37,.071,.071,coal)
    k.box(s*1.667,2.68,9.4,.15,.49,.29,steel)
    k.box(s*1.368,1.87,8.62,.15,.088,.38,coal)
    k.box(s*1.29,3.29,9.61,.21,.108,.27,'#ffc851')
  }
  return k.build(false)
}
export function forklift(lib:Library, scene:T.Object3D, x:number,z:number,yaw:number,paint=yellow) {
  const k=new Kit(lib,scene)
  k.node.position.set(x,0,z);k.node.rotation.y=yaw
  lib.footprint(k.node,0,.24,2.63,4.89)
  k.box(0,.61,-.3,1.39,.62,2.12,paint)
  k.box(0,.96,-1.01,1.46,.85,.68,paint)
  k.box(0,.52,-1.32,1.42,.27,.19,coal)
  k.box(0,1.01,-.32,.84,.2,.82,coal)
  k.box(0,1.29,-.62,.87,.69,.22,coal)
  k.box(0,1.52,-.33,.52,.64,.49,'#fa7f35')
  k.add('orb',0,2,-.25,.43,.48,.45,'#c88e63')
  k.cyl(0,2.21,-.25,.49,.19,yellow)
  k.box(0,2.34,-.26,1.48,.155,1.59,paint)
  k.cyl(-.5,2.49,-.59,.145,.18,'#ff7a21')
  k.box(0,1.19,.4,1.29,.48,.34,coal)
  for(const s of [-1,1]) {
    k.box(s*.66,1.58,-.94,.101,1.55,.104,coal)
    k.box(s*.66,1.56,.46,.101,1.58,.104,coal)
    k.box(s*.51,1.59,1.03,.133,2.97,.16,steel)
    for(const d of [-.94,.55]) {
      k.cyl(s*.662,.37,d,.74,.32,rubber,PI/2)
      k.cyl(s*.832,.37,d,.39,.05,silver,PI/2)
    }
  }
  k.box(0,2.99,1.025,1.13,.13,.19,coal)
  const lift=new Kit(lib,k.node)
  for(const s of [-1,1]) lift.box(s*.45,.05,1.66,.14,.094,1.39,steel)
  lift.box(0,.48,1.05,1.24,.86,.12,coal)
  pallet(lift,0,1.84,1.45,1.31,.095)
  carton(lift,0,.293,1.82,1.36,.94,1.21,'#d9a165')
  lift.build(false)
  k.build(false)
  return lift.node
}

export function worker(lib:Library, scene:T.Object3D, packing=false) {
  const k=new Kit(lib,scene)
  const vest=packing?'#fc7b2f':'#ffcb31'
  lib.footprint(k.node,0,.16,1.43,1.78)
  k.box(0,.77,0,.43,.25,.34,navy)
  k.box(0,1.115,0,.49,.64,.349,vest)
  k.box(0,1.073,0,.51,.108,.368,'#f1f9ce')
  k.box(0,1.286,0,.518,.112,.371,'#ecefbf')
  k.box(0,1.14,0,.05,.55,.39,coal)
  k.add('orb',0,1.584,.025,.386,.427,.38,'#ca8d5c')
  k.cyl(0,1.747,.026,.47,.17,packing?white:yellow)
  k.box(0,1.69,.14,.445,.075,.36,packing?white:yellow)
  for (const s of [-1,1]){
    k.bar([s*.297,1.36,0],[s*.32,1.015,.137],.176,blue)
    k.bar([s*.32,1.016,.137],[s*.293,1.03,.414],.146,'#cf9467')
    k.box(s*.304,1.04,.41,.15,.127,.14,rubber)
  }
  const legs:T.Group[]=[]
  for(const s of [-1,1]){
    const leg=new Kit(lib,k.node)
    leg.node.position.set(s*.13,.78,0)
    leg.box(0,-.34,0,.189,.7,.215,navy)
    leg.box(0,-.683,.041,.22,.158,.318,rubber)
    legs.push(leg.build(false))
  }
  if (!packing) {
    k.box(0,1.026,.422,.74,.049,.054,steel)
    for(const a of [-1,1]){
      k.box(a*.35,.566,.48,.042,.945,.051,silver)
      for(const b of [.51,1.08]) k.cyl(a*.302,.093,b,.17,.098,rubber,PI/2)
    }
    k.box(0,.22,.812,.834,.096,.94,steel)
    k.box(0,.481,.814,.789,.435,.86,blue)
    k.box(0,.705,.81,.84,.066,.911,'#5a9ed1')
    k.box(0,.745,.807,.686,.05,.75,navy)
  }
  k.build(false)
  return {body:k.node,legs}
}
