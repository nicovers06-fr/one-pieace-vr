import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const pi=Math.PI, tau=2*pi
export const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export function seeded(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export function paint(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void){
  const c=document.createElement('canvas'); c.width=w;c.height=h
  draw(c.getContext('2d')!)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

const timber=paint(1024,512,c=>{
  const r=seeded(9128)
  c.fillStyle='#f6ede6';c.fillRect(0,0,1024,512)
  for(let i=0;i<510;i++){
    const u=r()*1350-400, v=r()*512, len=r()*390+30
    c.fillStyle=i%4?'rgba(75,26,8,.09)':'rgba(255,255,255,.55)'
    const d=r()*7-3
    c.beginPath();c.moveTo(u,v)
    c.bezierCurveTo(u+len*.28,v-d,u+len*.74,v+2*d,u+len,v)
    c.quadraticCurveTo(u+len*.5,v+r()*4,u,v);c.fill()
  }
  for(let i=0;i<8;i++){
    const x=r()*944+40, y=12+r()*488
    c.strokeStyle='rgba(80,30,4,.18)'
    for(let j=0;j<3;j++){
      c.beginPath();c.ellipse(x,y,7+14*j+r()*6,1+2*j,0,0,tau);c.stroke()
    }
  }
})
timber.wrapS=timber.wrapT=T.RepeatWrapping
const wood=new T.MeshLambertMaterial({vertexColors:true,map:timber})
const plain=new T.MeshLambertMaterial({vertexColors:true})
const glow=new T.MeshBasicMaterial({vertexColors:true})
type Paint=number
type Piece=T.Mesh<T.BufferGeometry,T.Material>
export const dark=0x5d3229,oak=0xc47a45,walnut=0x93532f,teak=0xe3a964,iron=0x394252,gold=0xf3b754,ivory=0xffedc4,blue=0x20556a,deep=0x153949
export class Shop {
  root=new T.Group()
  mesh(g:T.BufferGeometry,x:number,y:number,z:number,col:Paint,m:T.Material=plain){
    const color=new T.Color(col)
    const rgb=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    const b=new T.Mesh(g,m); b.position.set(x,y,z);this.root.add(b);return b
  }
  plank(x:number,y:number,z:number,w:number,h:number,d:number,col:Paint,grained=true){
    const g=new T.BoxGeometry(w,h,d)
    if(grained){
      const pos=g.attributes.position
      for(let i=0;i<pos.count;i++){
        const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i)
        const uv=w>=d&&w>=h?[a,b+c]:h>d?[b,a+c]:[c,a+b]
        g.attributes.uv.setXY(i,uv[0]/3+x+y,uv[1]/1.3+z-y)
      }
    }
    return this.mesh(g,x,y,z,col,grained?wood:plain)
  }
  ball(x:number,y:number,z:number,r:number,col:Paint,ry=r,rz=r,lit=false){
    return this.mesh(new T.SphereGeometry(1,r<.035?6:10,r<.035?4:6).scale(r,ry,rz),x,y,z,col,lit?glow:plain)
  }
  tube(x:number,y:number,z:number,rt:number,rb:number,h:number,col:Paint,n=16){
    return this.mesh(new T.CylinderGeometry(rt,rb,h,n),x,y,z,col)
  }
  ring(x:number,y:number,z:number,r:number,d:number,col:Paint,arc=tau){
    return this.mesh(new T.TorusGeometry(r,d,6,Math.ceil(28*arc/tau),arc),x,y,z,col)
  }
  line(a:T.Vector3,b:T.Vector3,r:number,col:Paint){
    const v=b.clone().sub(a),p=a.clone().lerp(b,.5)
    const o=this.tube(p.x,p.y,p.z,r,r,v.length(),col,8)
    o.quaternion.setFromUnitVectors(V(0,1,0),v.normalize())
    return o
  }
  rope(pts:T.Vector3[],r:number,col:Paint,n=20){
    return this.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),n,r,6,false),0,0,0,col)
  }
  panel(map:T.Texture,x:number,y:number,z:number,w:number,h:number){
    const m=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide})
    return this.mesh(new T.PlaneGeometry(w,h),x,y,z,0xffffff,m)
  }
  // Bake child transforms into static geometry, one draw per shared material.
  finish(name:string,cast=true){
    this.root.updateMatrixWorld(true)
    const table=new Map<T.Material,T.BufferGeometry[]>()
    this.root.traverse(n=>{
      if(!(n instanceof T.Mesh))return
      const {geometry:g,material:m}=n as Piece
      if(!table.has(m))table.set(m,[])
      const geo=g.clone().applyMatrix4(n.matrixWorld)
      if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
      table.get(m)!.push(geo)
    })
    const group=new T.Group();group.name=name
    for(const [m,gs] of table){
      const geometry=mergeGeometries(gs)
      if(!geometry)throw Error('Géométries incompatibles dans '+name)
      const obj=new T.Mesh(geometry,m)
      obj.receiveShadow=true;obj.castShadow=cast&&!m.transparent;group.add(obj)
      gs.forEach(g=>g.dispose())
    }
    this.root.clear()
    return group
  }
  add(o:T.Object3D,x:number,y:number,z:number,angle=0,s=1){
    o.position.set(x,y,z); o.rotation.y=angle;o.scale.setScalar(s)
    this.root.add(o)
  }
}

const contact=paint(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'rgba(51,19,10,.63)');g.addColorStop(.54,'rgba(50,13,3,.35)');g.addColorStop(1,'rgba(45,5,0,0)')
  c.fillStyle=g;c.fillRect(0,0,128,128)
})
const aoMat=new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false})
export function contactShadow(s:Shop,x:number,z:number,w:number,d:number,y=.008){
  const o=s.mesh(new T.PlaneGeometry(w,d),x,y,z,0xffffff,aoMat);o.rotation.x=-pi/2;return o
}
export function cooper(s:Shop){
  for(let i=0;i<16;i++){
    const a=i*tau/16
    for(let j=0;j<3;j++){
      const r=[.423,.494,.494,.423],h=[0,.415,.825,1.24]
      const b=s.mesh(new T.CylinderGeometry(r[j+1],r[j],h[j+1]-h[j],2,1,true,a,tau/16-.003),0,(h[j]+h[j+1])/2,0,[oak,walnut,0xe29b52,0xc17a39][i%4],wood)
      b.geometry.computeVertexNormals()
    }
  }
  s.tube(0,.62,0,.42,.42,1.22,dark,32)
  for(const [y,r] of [[.11,.45],[.42,.502],[.82,.502],[1.13,.45]]){
    const dr=y<.2?.007:y>1?-.007:0
    s.tube(0,y,0,r+dr,r-dr,.083,iron,32)
    s.tube(0,y+.038,0,r+dr+.002,r+dr+.002,.008,0xa7aeb1,32)
    for(let i=0;i<8;i++)s.ball(Math.sin(i*pi/4)*r,y,Math.cos(i*pi/4)*r,.015,0x9398a1)
  }
  s.tube(0,1.235,0,.407,.407,.017,teak,32)
  for(let x=-.3;x<.4;x+=.15)s.plank(x,1.244,0,.006,.003,2*Math.sqrt(.403**2-x*x),walnut)
}
