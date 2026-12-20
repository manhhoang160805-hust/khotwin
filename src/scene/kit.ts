import * as T from 'three'

export const steel = '#354a61', coal = '#192433', navy = '#244476', orange = '#fa942e',
  yellow = '#ffc336', blue = '#2468bd', silver = '#b7c8d7', white = '#f1f6fa', rubber = '#17202c',
  glass = '#28445b'
type Primitive = 'box' | 'round' | 'cone' | 'orb'
type Part = { m: T.Matrix4; c: T.Color }
export const PI = Math.PI
const up = new T.Vector3(0,1,0)
const temp = new T.Object3D()

// A small geometry and texture store scoped to a single WebGL context.
export class Library {
  geometry = {
    box:new T.BoxGeometry(), round:new T.CylinderGeometry(.5,.5,1,12),
    cone:new T.CylinderGeometry(.12,.5,1,8), orb:new T.SphereGeometry(.5,10,7),
    plane:new T.PlaneGeometry(),
  }
  plain = new T.MeshLambertMaterial()
  ink = new T.MeshBasicMaterial()
  maps = new Map<string, T.CanvasTexture>()
  materials = new Set<T.Material>([this.plain,this.ink])

  texture(key:string,w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void) {
    if (!this.maps.has(key)) {
      const node = document.createElement('canvas')
      node.width = w; node.height = h
      draw(node.getContext('2d')!)
      const map = new T.CanvasTexture(node)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 8
      this.maps.set(key,map)
    }
    return this.maps.get(key)!
  }
  plane(parent:T.Object3D, map:T.Texture, w:number,h:number, x:number,y:number,z:number,
    floor = false, lit = false, alpha = false) {
    const options = {map, transparent:alpha, depthWrite:!alpha, side:T.DoubleSide}
    const mat = lit ? new T.MeshLambertMaterial(options) : new T.MeshBasicMaterial(options)
    this.materials.add(mat)
    const mesh = new T.Mesh(this.geometry.plane,mat)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,1)
    if (floor) mesh.rotation.x = -PI/2
    mesh.receiveShadow = lit
    parent.add(mesh)
    return mesh
  }
  sign(parent:T.Object3D, label:string, x:number,y:number,z:number,w:number,h:number,
    bg=navy,fg=white,yaw=0) {
    const width = 512, height = Math.round(512*h/w)
    const tex = this.texture('label'+[label,bg,fg,height].join(':'),width,height,c=>{
      c.fillStyle = bg
      c.fillRect(0,0,width,height)
      c.fillStyle = fg
      c.textAlign='center'; c.textBaseline='middle'
      c.font='bold '+height*.74+'px Arial'
      c.fillText(label,width/2,height*.54,width*.9)
    })
    const mesh = this.plane(parent,tex,w,h,x,y,z)
    mesh.rotation.y = yaw
    return mesh
  }
  footprint(parent:T.Object3D, x:number,z:number,w:number,d:number,y=.04) {
    const tex = this.texture('contact',128,128,c=>{
      const grad = c.createRadialGradient(64,64,12,64,64,64)
      grad.addColorStop(0,'rgba(10,16,27,.6)')
      grad.addColorStop(.75,'rgba(10,16,27,.23)')
      grad.addColorStop(1,'rgba(10,16,27,0)')
      c.fillStyle=grad
      c.fillRect(0,0,128,128)
    })
    return this.plane(parent,tex,w,d,x,y,z,true,false,true)
  }
  free(scene:T.Scene) {
    scene.traverse(child=>{
      if (child instanceof T.InstancedMesh) child.dispose()
      if (child instanceof T.DirectionalLight) child.shadow.dispose()
        if (child instanceof T.Mesh || child instanceof T.Line) {
        child.geometry.dispose()
        for (const m of Array.isArray(child.material) ? child.material : [child.material]) m.dispose()
      }
    })
    for (const m of this.materials) m.dispose()
    for (const m of this.maps.values()) m.dispose()
    Object.values(this.geometry).forEach(g=>g.dispose())
    scene.clear()
  }
}

// Boxes, cylinders and cones in a static assembly become one instanced draw call per primitive.
export class Kit {
  readonly parts: Record<Primitive, Part[]> = {box:[],round:[],cone:[],orb:[]}
  readonly node = new T.Group()
  lib: Library
  constructor(lib:Library, parent?:T.Object3D) {
    this.lib=lib
    parent?.add(this.node)
  }
  add(kind:Primitive,x:number,y:number,z:number,w:number,h:number,d:number,color:string,
    yaw=0, pitch=0, roll=0) {
    temp.position.set(x,y,z)
    temp.scale.set(w,h,d)
    temp.rotation.set(pitch,yaw,roll,'YXZ')
    temp.updateMatrix()
    this.parts[kind].push({m:temp.matrix.clone(),c:new T.Color(color)})
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,yaw=0,pitch=0,roll=0) {
    this.add('box',x,y,z,w,h,d,color,yaw,pitch,roll)
  }
  cyl(x:number,y:number,z:number,d:number,h:number,color:string,roll=0,pitch=0) {
    this.add('round',x,y,z,d,h,d,color,0,pitch,roll)
  }
  bar(a:[number,number,number],b:[number,number,number],thickness:number,color:string) {
    const v = new T.Vector3(...a), delta = new T.Vector3(...b).sub(v)
    temp.position.copy(v).addScaledVector(delta,.5)
    temp.scale.set(thickness,delta.length(),thickness)
    temp.quaternion.setFromUnitVectors(up,delta.normalize())
    temp.updateMatrix()
    this.parts.box.push({m:temp.matrix.clone(),c:new T.Color(color)})
  }
  build(shadow=true,material:T.Material=this.lib.plain) {
    for (const key of Object.keys(this.parts) as Primitive[]) {
      const list = this.parts[key]
      if (!list.length) continue
      const mesh = new T.InstancedMesh(this.lib.geometry[key],material,list.length)
      list.forEach((part,i)=>{mesh.setMatrixAt(i,part.m);mesh.setColorAt(i,part.c)})
      mesh.castShadow=shadow
      mesh.receiveShadow=true
      mesh.computeBoundingSphere()
      this.node.add(mesh)
      list.length=0
    }
    return this.node
  }
}

export function stripe(k:Kit,x:number,z:number,w:number,d:number,color=yellow) {
  k.box(x,.027,z,w,.024,d,color)
}

export function carton(k:Kit,x:number,y:number,z:number,w:number,h:number,d:number,color:string,detail=true) {
  k.box(x,y+h/2,z,w,h,d,color)
  if (detail) {
    k.box(x,y+h+.005,z,w*.13,.015,d+.008,'#f0cf92')
    k.box(x,y+h*.785,z+d/2+.004,w*.13,h*.43,.016,'#f0cf92')
    k.box(x-w*.24,y+h*.48,z+d/2+.012,w*.27,h*.3,.018,'#ede8d8')
    k.box(x+w*.5+.004,y+h*.56,z+d*.17,.015,h*.28,d*.33,'#efecde')
  }
}
export function pallet(k:Kit,x:number,z:number,w=1.5,d=1.38,y=0) {
  k.box(x,y+.155,z,w,.095,d,'#ba8553')
  for(const side of [-1,0,1]) k.box(x+side*w*.42,y+.066,z,.14,.132,d,'#9b643b')
}
export function cone(k:Kit,x:number,z:number) {
  k.box(x,.06,z,.45,.1,.45,coal)
  k.add('cone',x,.405,z,.39,.66,.39,'#ff6427')
  k.cyl(x,.46,z,.245,.105,white)
}
export function bollard(k:Kit,x:number,z:number) {
  k.box(x,.08,z,.38,.15,.38,coal)
  k.cyl(x,.57,z,.24,1.05,yellow)
  k.cyl(x,.77,z,.25,.19,coal)
}
