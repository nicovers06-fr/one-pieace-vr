import * as T from 'three'

const {cos, sin, PI, abs, max, min} = Math
const TAU=2*PI
type Pt = [number,number,number]
const mahogany=0x6f3523, walnut=0x95502b, board=0xbd7741, honey=0xe6a45e, golden=0xe9a447
const ebony=0x41232a, navy=0x243b49, brass=0xcb8134, ivory=0xffedbf, jade=0x286765
const sky=0x37839a, rust=0xb33024, alum=0x79949a

function texture(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  paint(c.getContext('2d')!)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=2
  return t
}

function shineTexture(){
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'rgba(255,255,255,1)')
    g.addColorStop(.38,'rgba(255,255,255,.62)')
    g.addColorStop(.8,'rgba(255,255,255,.10)')
    g.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
}

// Build indexed geometry directly in world coordinates. Each finish() call
// emits a single mesh even when it contains hundreds of separate props.
class Batch {
  pos:number[]=[]; normal:number[]=[]; color:number[]=[]; uv:number[]=[]; idx:number[]=[]
  frame=new T.Matrix4()
  private matrix=new T.Matrix4()
  private normals=new T.Matrix3()
  private v=new T.Vector3()
  private n=new T.Vector3()
  private rgb=new T.Color()
  private up=new T.Vector3(0,1,0)
  private axis=new T.Vector3()
  constructor(private cache: Map<string,T.BufferGeometry>){}
  private cached(key:string,f:()=>T.BufferGeometry){
    if(!this.cache.has(key))this.cache.set(key,f())
    return this.cache.get(key)!
  }
  at(p:Pt,angle:number,scale:number,build:()=>void){
    const saved=this.frame
    this.frame=saved.clone().multiply(new T.Matrix4().makeRotationY(angle).scale(new T.Vector3().setScalar(scale)).setPosition(...p))
    build(); this.frame=saved
  }
  put(g:T.BufferGeometry,col:number,p:Pt,d:Pt,rot:Pt|T.Quaternion=[0,0,0],grain=false){
    const q=rot instanceof T.Quaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...rot))
    const m=this.matrix.compose(this.v.set(...p),q,this.n.set(...d)).premultiply(this.frame)
    this.normals.getNormalMatrix(m)
    const start=this.pos.length/3, a=g.attributes, base=this.rgb.setHex(col)
    for(let i=0;i<a.position.count;i++){
      const v=this.v.fromBufferAttribute(a.position,i)
      if(grain){
        const x=v.x*d[0],y=v.y*d[1],z=v.z*d[2]
        if(d[0]>=d[1]&&d[0]>=d[2])this.uv.push(x*.36+p[0],y+z+p[1])
        else if(d[1]>=d[2])this.uv.push(y*.44+p[1],x+z+p[0])
        else this.uv.push(z*.34+p[0],x+y+p[2])
      }else this.uv.push(a.uv.getX(i),a.uv.getY(i))
      v.applyMatrix4(m)
      const n=this.n.fromBufferAttribute(a.normal,i).applyNormalMatrix(this.normals)
      this.pos.push(v.x,v.y,v.z);this.normal.push(n.x,n.y,n.z)
      this.color.push(base.r,base.g,base.b)
    }
    const indices=g.index
    if(indices)for(let i=0;i<indices.count;i++)this.idx.push(start+indices.getX(i))
    else for(let i=0;i<a.position.count;i++)this.idx.push(start+i)
  }
  box(c:number,p:Pt,d:Pt,r:Pt=[0,0,0]){
    this.put(this.cached('box',()=>new T.BoxGeometry()),c,p,d,r,true)
  }
  ball(c:number,p:Pt,r:number,h=r,d=r,rot:Pt=[0,0,0]){
    const size=max(r,h,d), n=size<.035?5:size<.08?7:9
    this.put(this.cached('sphere'+n,()=>new T.SphereGeometry(1,n,n===9?6:n===7?4:3)),c,p,[r,h,d],rot)
  }
  cyl(c:number,p:Pt,r:number,h:number,rb=r,rot:Pt=[0,0,0],seg=max(r,rb)<.095?8:12,open=false){
    const f=r/rb
    this.put(this.cached((open?'o':'c')+f+'-'+seg,()=>new T.CylinderGeometry(f,1,1,seg,1,open)),c,p,[rb,h,rb],rot)
  }
  line(c:number,a:Pt,b:Pt,r:number){
    const dir=this.axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const h=dir.length()
    this.put(this.cached('rod',()=>new T.CylinderGeometry(1,1,1,7)),c,
      [(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r,h,r],
      new T.Quaternion().setFromUnitVectors(this.up,dir.normalize()))
  }
  rope(c:number,p:Pt[],r:number,n=16){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(p.map(t=>new T.Vector3(...t))),n,r,6)
    this.put(g,c,[0,0,0],[1,1,1]);g.dispose()
  }
  ring(c:number,p:Pt,r:number,rim:number,rot:Pt=[0,0,0],n=24){
    const f=rim/r
    this.put(this.cached('t'+f+'-'+n,()=>new T.TorusGeometry(1,f,6,n)),c,p,[r,r,r],rot)
  }
  plane(c:number,p:Pt,w:number,h:number,r:Pt=[0,0,0]){
    this.put(this.cached('plane',()=>new T.PlaneGeometry()),c,p,[w,h,1],r)
  }
  finish(parent:T.Group,name:string,material:T.Material,cast=false,receive=true){
    const g=new T.BufferGeometry()
    for(const [k,buffer] of Object.entries({position:this.pos,normal:this.normal,color:this.color,uv:this.uv})){
      g.setAttribute(k,new T.Float32BufferAttribute(buffer,k==='uv'?2:3))
      buffer.length=0
    }
    g.setIndex(this.idx);this.idx.length=0
    const o=new T.Mesh(g,material);o.castShadow=cast;o.receiveShadow=receive;o.name=name
    parent.add(o)
  }
}

export function createPantry(){
  const group=new T.Group(), banquet=new T.Group()
  group.name='Réserve et office';banquet.name='Table du repas'
  group.add(banquet)
  let seed=341471
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const cache=new Map<string,T.BufferGeometry>()
  const wood=new Batch(cache), m=new Batch(cache), shadows=new Batch(cache),lit=new Batch(cache)
  const paper=new Batch(cache),sun=new Batch(cache)
  const grain=texture(512,256,c=>{
    c.fillStyle='#fffbf6';c.fillRect(0,0,512,256)
    for(let i=0;i<330;i++){
      const x=rand()*690-240,y=rand()*256,w=12+rand()*200,d=rand()*4-2
      c.fillStyle=i%4?'rgba(75,14,0,.115)':'rgba(255,255,255,.38)'
      c.beginPath();c.moveTo(x,y)
      c.bezierCurveTo(x+.34*w,y+d,x+.5*w,y-d,x+w,y)
      c.quadraticCurveTo(x+.47*w,y+rand()*2.2,x,y);c.fill()
    }
    for(let i=0;i<8;i++){
      const x=40+rand()*411,y=rand()*238+8
      c.strokeStyle='rgba(104,40,13,.18)'
      for(let j=0;j<3;j++){
        c.beginPath();c.ellipse(x,y,4+10*j,1+1.6*j,0,0,TAU);c.stroke()
      }
    }
  })
  const stamp=texture(256,128,c=>{
    c.fillStyle=c.strokeStyle='#5e301f';c.lineWidth=5
    c.beginPath();c.arc(128,22,10,0,TAU);c.stroke()
    c.beginPath();c.moveTo(128,31);c.lineTo(128,80);c.moveTo(106,45);c.lineTo(150,45)
    c.moveTo(94,59);c.quadraticCurveTo(128,102,162,59);c.stroke()
    for(const x of [30,173])c.fillRect(x,54,53,4)
    c.font='bold 29px Georgia, serif';c.textAlign='center';c.fillText('LADY MARY',128,116)
  })
  const soft=shineTexture()
  const timber=new T.MeshLambertMaterial({vertexColors:true,map:grain})
  const solid=new T.MeshLambertMaterial({vertexColors:true})
  const unlit=new T.MeshBasicMaterial({vertexColors:true})
  const shadowMat=new T.MeshBasicMaterial({vertexColors:true,map:soft,transparent:true,opacity:.66,depthWrite:false})
  const sunMat=new T.MeshBasicMaterial({vertexColors:true,map:soft,transparent:true,opacity:.25,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  function ao(x:number,z:number,w:number,d:number,y=.003){
    shadows.plane(0x371921,[x,y,z],w,d,[-PI/2,0,0])
  }
  const floor=[0xd3965d,0xc58150,0xcc8c56,0xd18d56,0xbc7544,0xc78651,0xd9985f]
  wood.box(ebony,[0,-.076,1.42],[11,.14,12.92])
  for(let i=0;i<40;i++){
    const z=-4.82+.321*i
    let x=-5.5
    while(x<5.49){
      const size=min(5.5-x,(x===-5.5?.6:3)+rand()*2.55)
      wood.box(floor[Math.floor(rand()*floor.length)],[x+size*.5,-.029,z],[size-.009,.058,.314])
      if(size>.15)for(const dz of [-.091,.091])m.cyl(0x75492c,[x+.041,0,z+dz],.012,.003,.012,[0,0,0],6)
      x+=size
    }
  }
  for(const sign of [-1,1]){
    for(let row=0;row<14;row++){
      const y=.15+.3*row
      wood.box(row<4?0x205261:row%2?board:0xb56937,[sign*5.5,y,1.4],[.18,.295,12.9])
    }
    wood.box(mahogany,[5.37*sign,1.21,1.4],[.12,.126,12.9])
    for(let i=0;i<8;i++){
      const z=-4.71+1.75*i
      wood.box(walnut,[5.25*sign,1.63,z],[.34,3.38,.26],[0,0,sign*-.09])
      wood.box(mahogany,[4.62*sign,3.55,z],[.32,1.82,.26],[0,0,sign*.91])
      wood.box(navy,[5.15*sign,.38,z],[.435,.146,.3])
      wood.box(brass,[5.15*sign,.48,z],[.44,.038,.312])
    }
    wood.box(mahogany,[sign*5.29,3.68,1.37],[.54,.42,12.8])
  }
  wood.box(mahogany,[0,4.217,1.42],[11,.16,12.9])
  for(let i=0;i<24;i++)wood.box(i%2?0xa66036:0x995128,[i*.46-5.29,4.121,1.43],[.452,.06,12.92])
  for(let i=0;i<8;i++){
    const z=-4.71+1.75*i
    wood.box(mahogany,[0,3.94,z],[10.78,.344,.27])
    wood.box(board,[0,3.77,z],[10.28,.05,.22])
  }

  // Hull openings are actual cutouts through the timber, exposing the exterior sky.
  const holes=[[-3.14,2.38,.71],[0,2.63,.88],[3.14,2.38,.71]]
  const back=new T.Shape()
  back.moveTo(-5.5,0);back.lineTo(5.5,0);back.lineTo(5.5,4.3);back.lineTo(-5.5,4.3);back.closePath()
  for(const [x,y,r] of holes){
    const hole=new T.Path();hole.absarc(x,y,r,0,TAU,true);back.holes.push(hole)
  }
  const rearGeometry=new T.ShapeGeometry(back,28)
  wood.put(rearGeometry,0xca8347,[0,0,-4.93],[1,1,1])
  rearGeometry.dispose()
  for(let j=0;j<17;j++){
    const y=.123+j*.244
    let x0=-5.5
    for(const [x,y0,r] of holes){
      const w=Math.sqrt(max(0,(r+.036)**2-(y-y0)**2))
      const x1=x-w
      wood.box(0x99512f,[(x1+x0)*.5,y,-4.919],[x1-x0,.009,.01])
      x0=x+w
    }
    wood.box(0x99512f,[(5.5+x0)*.5,y,-4.919],[5.5-x0,.009,.01])
  }
  for(let i=0;i<33;i++)wood.box(i%2?0x245264:0x2a5a66,[-5.28+i*.33,.644,-4.877],[.322,1.29,.132])
  wood.box(walnut,[0,1.36,-4.795],[10.83,.16,.28])
  wood.box(honey,[0,1.454,-4.795],[10.83,.04,.32])
  for(const [x,y,r] of holes){
    m.ring(ebony,[x,y,-4.86],r+.111,.181,[0,0,0],40)
    m.ring(navy,[x,y,-4.766],r+.093,.152,[0,0,0],40)
    m.ring(golden,[x,y,-4.699],r+.197,.042,[0,0,0],40)
    m.ring(brass,[x,y,-4.649],r+.076,.093,[0,0,0],40)
    m.ring(0xffcd6b,[x,y,-4.618],r+.013,.035,[0,0,0],40)
    for(let i=0;i<14;i++){
      const a=TAU*i/14
      m.ball(0xffcb70,[x+(r+.099)*cos(a),y+(r+.099)*sin(a),-4.555],.024)
    }
    for(const d of [-1,1])wood.box(navy,[x+d*r*.386,y,-4.872],[.052,1.87*r,.07])
    wood.box(navy,[x,y+.19*r,-4.874],[r*2,.054,.072])
    sun.plane(0xffda92,[x+.56,.013,-2.61],r*3.1,r*5.7,[-PI/2,0,.34])
    sun.plane(0xffefb5,[x,y,-4.44],r*3,r*3.2)
  }
  for(const x of [-4.84,-1.62,1.62,4.84]){
    wood.box(mahogany,[x,1.93,-4.58],[.285,3.88,.349])
    for(const y of [.36,1.33,3.47]){
      wood.box(navy,[x,y,-4.58],[.33,.16,.395])
      wood.box(brass,[x,y+.089,-4.58],[.34,.035,.41])
    }
    for(const d of [-1,1])wood.box(walnut,[x+.322*d,3.51,-4.605],[.15,1.025,.191],[0,0,-d*.89])
  }
  // Opposite bulkhead and twin doors, so turning around in VR is useful.
  wood.box(0x854529,[0,2.1,7.77],[11,4.22,.19])
  for(const s of [-1,1]){
    wood.box(ebony,[s*.763,1.411,7.622],[1.525,2.829,.17])
    for(let j=0;j<6;j++)wood.box(j%2?jade:0x235851,[s*(.14+j*.246),1.378,7.526],[.237,2.724,.103])
    for(const y of [.14,1.29,2.644])wood.box(mahogany,[s*.76,y,7.443],[1.447,.146,.088])
    m.cyl(navy,[s*.764,2,7.444],.365,.098,.365,[PI/2,0,0],24)
    m.ring(golden,[s*.764,2,7.387],.355,.048,[0,0,0],28)
    m.ball(golden,[s*.243,1.238,7.312],.098)
    wood.box(mahogany,[s*1.593,1.521,7.55],[.192,3.052,.42])
    wood.box(walnut,[s*3.41,1.9,7.55],[.23,3.78,.28])
  }
  wood.box(mahogany,[0,2.937,7.517],[3.57,.246,.45])

  function lantern(x:number,z:number,y:number){
    m.line(ebony,[x,3.96,z],[x,y+.447,z],.018)
    m.ring(brass,[x,y+.347,z],.098,.023)
    m.cyl(navy,[x,y+.213,z],.074,.136,.248)
    m.cyl(golden,[x,y+.155,z],.249,.039)
    lit.cyl(0xffe69b,[x,y,z],.177,.32,.151)
    m.cyl(navy,[x,y-.163,z],.209,.067,.169)
    m.cyl(brass,[x,y-.211,z],.172,.036,.134)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      m.line(mahogany,[x+.147*cos(a),y-.166,z+.147*sin(a)],[x+.19*cos(a),y+.148,z+.19*sin(a)],.014)
    }
    sun.plane(0xffae51,[x,y,z+.204],1.22,1.22)
  }
  for(const s of [-1,1]){lantern(s*2.23,-1.23,3.1);lantern(s*3.92,4.026,2.888)}
  lantern(0,6.418,3.14)

  function barrel(x:number,z:number,r:number){
    const angle=rand()
    wood.at([x,.005,z],angle,r,()=>{
      const k=[0x9b4d25,0xaa572a,0xd18c45,0xbb6a2e]
      for(let j=0;j<16;j++){
        const a=j*PI/8
        for(const i of [-1,0,1]){
          const h=new T.CylinderGeometry(.496-(i===1?.069:0),.496-(i===-1?.069:0),.41,2,1,true,a,PI/8-.005)
          const u=h.attributes.uv
          for(let v=0;v<u.count;v++)u.setXY(v,(u.getY(v)+i)*.37,u.getX(v)*.2)
          wood.put(h,k[(j*3+1)%4],[0,.618+i*.41,0],[1,1,1])
          h.dispose()
        }
      }
      wood.cyl(ebony,[0,.615,0],.421,1.226,.421,[0,0,0],24)
      wood.cyl(board,[0,1.225,0],.409,.022,.409,[0,0,0],24)
      wood.box(honey,[0,.631,.501],[.233,.166,.021])
    })
    m.at([x,.005,z],angle,r,()=>{
      for(const [y,v,taper] of [[.125,.457,.008],[.449,.504,0],[.786,.504,0],[1.111,.457,-.008]]){
        m.cyl(navy,[0,y,0],v+taper,.089,v-taper,[0,0,0],24)
        m.cyl(alum,[0,y+.045,0],v+.002+taper,.011,v+.002+taper,[0,0,0],24)
        for(let i=0;i<5;i++){
          const a=i*TAU/5
          m.ball(brass,[v*cos(a),y,v*sin(a)],.016)
        }
      }
      m.ball(brass,[0,.64,.546],.071,.068,.068)
    })
    ao(x,z,1.84*r,1.68*r)
  }

  function box(x:number,y:number,z:number,r:number,angle:number,kind=0){
    const h=kind?.48:.899
    wood.at([x,y,z],angle,r,()=>{
      for(let i=0;i<4;i++)wood.box(i%2?0xc78642:0xc0743f,[0,(i+.5)*h/4,0],[1.096,h*.25-.009,.87])
      for(const k of [-1,1]){
        for(const d of [-1,1])wood.box(honey,[k*.514,h*.5,d*.436],[.102,h,.092])
        for(const height of [.055,h-.055]){
          wood.box(honey,[0,height,k*.446],[1.124,.097,.083])
          wood.box(0xd0975a,[k*.537,height,0],[.069,.097,.851])
        }
        wood.box(honey,[k*.546,h*.5,0],[.057,.086,kind?.92:1.04],[kind?.33:.72,0,0])
      }
    })
    if(!kind){
      paper.at([x,y,z],angle,r,()=>paper.plane(0xffffff,[0,h*.5,.436],.87,.451))
    }else{
      m.at([x,y,z],angle,r,()=>{
        for(let n=0;n<20;n++){
          const u=(n%5-2)*.185,v=(Math.floor(n/5)-1.5)*.177,w=h+.025+.05*rand()
          m.ball(kind===1?(n%3?0xff970b:0xf76f18):kind===2?(n%3?0xbf2724:0xf84722):0x8cbe3c,[u,w,v],.104,.097)
          m.ball(0x407337,[u+.021,w+.09,v],.053,.019,.027,[0,0,.49])
        }
      })
    }
    ao(x,z,2.13*r,1.93*r,y+.003)
  }

  function bottle(x:number,y:number,z:number,r:number){
    const col=[jade,0x354327,0x7d2c22,0x6a371d,0x557252,sky][Math.floor(rand()*6)]
    m.at([x,y,z],0,r,()=>{
      m.cyl(col,[0,.139,0],.09,.278,.091,[0,0,0],8,true)
      m.cyl(col,[0,.319,0],.037,.091,.09,[0,0,0],8,true)
      m.cyl(col,[0,.411,0],.036,.1,.036,[0,0,0],8,true)
      m.cyl(golden,[0,.459,0],.048,.035)
      m.cyl(board,[0,.486,0],.029,.024)
      m.cyl(ivory,[0,.146,0],.092,.103,.092,[0,0,0],8,true)
      m.cyl(rust,[0,.115,0],.093,.017,.093,[0,0,0],8,true)
    })
  }
  function shelf(x:number,z:number,side:number){
    const angle=-side*PI/2
    wood.at([x,0,z],angle,1,()=>{
      wood.box(mahogany,[0,1.451,-.342],[2.916,2.89,.063])
      for(const y of [.12,.78,1.449,2.112,2.83]){
        wood.box(board,[0,y,0],[2.94,.104,.71])
        wood.box(honey,[0,y+.049,.35],[2.95,.062,.047])
        wood.box(walnut,[0,y+.209,.348],[2.9,.05,.038])
      }
      for(const u of [-1.416,0,1.416])wood.box(walnut,[u,1.476,0],[.101,2.951,.711])
    })
    for(let i=0;i<10;i++){
      const v=z+side*((i-4.5)*.265)
      bottle(x-side*.088,1.5,v,.756+rand()*.384)
      if(i%2===0)bottle(x-side*.072,2.171,v,.824)
    }
    for(const i of [-1,1]){
      const zz=z+i*.704
      for(const j of [-.29,.29]){
        const col=j>0?0xc2643b:0x9ea88c
        m.cyl(col,[x,.982,zz+j],.198,.287,.226)
        m.cyl(golden,[x,1.157,zz+j],.217,.063)
        m.cyl(navy,[x,1.206,zz+j],.095,.071)
      }
      wood.box(board,[x,.435,zz],[.62,.445,1.182])
    }
  }
  for(const s of [-1,1]){
    shelf(s*4.838,-2.066,s)
    shelf(s*4.838,3.257,s)
    shelf(s*4.838,6.21,s)
    barrel(s*3.79,-.56,s===1?1.148:1.043)
    barrel(s*4.51,.693,.936)
    barrel(s*3.78,4.573,1.17)
    box(s*3.68,.005,2.394,.934,s*.165)
    box(s*3.66,.855,2.342,.72,-s*.228,s>0?3:2)
  }
  for(let i=0;i<2;i++){
    box(-3.92,.005+i*.919,-2.12,1.021,-.085+i*.166)
    box(3.43,.005+i*.842,-2.12,.934,-.18+i*.395)
    box(2.83,.006+i*.969,6.233,1.063,-.2-i*.123)
  }
  box(-2.828,.006,-2.445,.91,.162)
  box(-2.828,.83,-2.425,.872,.044,1)
  box(-2.819,.006,6.545,1.064,.098)
  box(-2.849,.966,6.545,.946,-.134,3)
  box(2.257,.005,-2.419,1.113,-.13)
  box(2.257,1.009,-2.419,.93,.12,2)
  barrel(-1.688,-3.62,.999);barrel(-.646,-3.786,1.13)
  barrel(.369,-3.692,.852);barrel(1.307,-3.71,.951)
  box(.064,.005,-2.614,.993,.006)
  box(.011,.917,-2.624,.777,-.156,3)
  for(const [x,z,r] of [[3.71,1.204,.411],[-3.63,1.451,.441],[-3.852,-3.191,.451]]){
    for(let i=0;i<6;i++)m.ring(0xdeb060,[x,.041+i*.062,z],r-i*.016,.035,[PI/2,0,0],24)
    m.rope(0xf1c277,[[x+r,.315,z],[x+.542,.083,z+.09],[x+.333,.044,z+.344],[x-.211,.037,z+.525]],.031)
    ao(x,z,1.78,1.59)
  }
  // Strings of dried peppers, garlic, and cured hams.
  for(const side of [-1,1]){
    const x=side*3.995,z=-1.582
    m.line(ebony,[x-.968,3.516,z],[x+.888,3.516,z],.05)
    for(const k of [-1,1])m.line(ebony,[x+k*.724,3.97,z],[x+k*.724,3.516,z],.021)
    for(let i=0;i<6;i++){
      const u=x-.79+i*.302,h=2.628+rand()*.443
      m.line(board,[u,3.52,z],[u,h-.217,z],.014)
      if(i===2||i===5){
        m.ball(0x9e4229,[u,h-.088,z],.159,.318,.132,[0,0,-.196])
        m.ball(0xdd9262,[u-.014,h-.238,z+.056],.126,.119,.079)
        m.ring(honey,[u+.029,h+.105,z],.123,.013,[PI/2,0,0])
      }else for(let j=0;j<8;j++){
        const dx=(j%2?1:-1)*.056
        m.ball(i%2?0xe3311f:ivory,[u+dx,h+.101-j*.062,z+rand()*.087],.057,i%2?.133:.069,.059,[0,0,dx*7.7])
        m.ball(0x486434,[u+dx*.44,h+.183-j*.062,z+.04],.047,.031,.047)
      }
    }
  }
  // A soft fan of illuminated air, fading entirely before reaching the viewer.
  const taper=texture(128,192,c=>{
    const radial=c.createLinearGradient(0,0,128,0)
    radial.addColorStop(0,'rgba(255,255,255,0)')
    radial.addColorStop(.33,'rgba(255,255,255,.92)')
    radial.addColorStop(.68,'rgba(255,255,255,1)')
    radial.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=radial;c.fillRect(0,0,128,192)
    c.globalCompositeOperation='destination-in'
    const g=c.createLinearGradient(0,0,0,192)
    g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.6,'rgba(255,255,255,.28)')
    g.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=g;c.fillRect(0,0,128,192)
  })
  const beamMat=new T.MeshBasicMaterial({map:taper,color:0xffe6b4,opacity:.195,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
  const beamBatch=new Batch(cache)
  for(const [x,y,r] of holes){
    for(const d of [-1,1]){
      const g=new T.PlaneGeometry(1,1)
      const attr=g.attributes.position
      for(let i=0;i<4;i++){
        const dst=i>1?1:0
        attr.setXYZ(i,x+d*.27+dst*1.14+attr.getX(i)*(r+dst*.82),y+.51-dst*(y+.66),-4.55+dst*4.59)
      }
      beamBatch.put(g,0xffffff,[0,0,0],[1,1,1]);g.dispose()
    }
  }

  wood.finish(group,'Membrures et menuiserie',timber)
  m.finish(group,'Vivres et ferrures',solid)
  lit.finish(group,'Flammes des lanternes',unlit,false,false)
  paper.finish(group,'Marquages de la compagnie',new T.MeshLambertMaterial({map:stamp,alphaTest:.39}))
  beamBatch.finish(group,'Rayons dans les hublots',beamMat,false,false)
  sun.finish(group,'Lumière diffuse',sunMat,false,false)
  shadows.finish(group,'Ombres du mobilier',shadowMat,false,false)

  // Low trestle table with a checked strip of cotton and shared dishes.
  for(let n=0;n<5;n++)wood.box(n%2?board:0xcb7f39,[0,.696,.396+n*.177],[3.32,.102,.172])
  for(const s of [-1,1]){
    wood.box(mahogany,[s*1.35,.35,.75],[.163,.686,.211])
    wood.box(walnut,[s*1.35,.07,.75],[.211,.136,.851])
    wood.box(mahogany,[s*1.35,.593,.75],[.234,.137,.821])
    wood.box(walnut,[s*1.101,.436,.75],[.113,.742,.121],[0,0,s*.899])
    ao(s*1.35,.75,.688,1.35)
  }
  wood.box(walnut,[0,.192,.75],[2.98,.129,.124])
  ao(0,.75,4.76,1.85)
  const check=texture(128,128,c=>{
    c.fillStyle='#ffecc7';c.fillRect(0,0,128,128)
    c.fillStyle='rgba(185,30,30,.61)';c.fillRect(0,0,64,128);c.fillRect(0,0,128,64)
    c.fillStyle='#f9b791';c.fillRect(93,0,4,128);c.fillRect(0,93,128,4)
  })
  check.repeat.set(18,2)
  const strip=new T.Mesh(new T.BoxGeometry(3.355,.008,.386),new T.MeshLambertMaterial({map:check}))
  strip.position.set(0,.753,.742);strip.receiveShadow=true;banquet.add(strip)
  function dish(x:number,z:number,r:number,y=.759){
    ao(x,z,r*3.1,r*2.88,.758)
    m.cyl(ivory,[x,y+.034,z],r,.065,r*.711,[0,0,0],24)
    m.ring(jade,[x,y+.063,z],r*.863,.006,[PI/2,0,0])
    m.ring(0xffdf8d,[x,y+.064,z],r*.967,.006,[PI/2,0,0])
  }
  function meat(x:number,z:number){
    dish(x,z,.303)
    ao(x,z,.52,.436,.828)
    m.line(ivory,[x-.344,.876,z+.046],[x+.344,.947,z-.046],.035)
    for(const d of [-1,1])for(const k of [-1,1])m.ball(ivory,[x+.344*d,.909+d*.036+k*.023,z-.046*d],.047,.042,.044)
    m.ball(0xaa4022,[x,.933,z],.234,.13,.143,[0,.126,.107])
    m.ball(0xd7622c,[x,.954,z+.006],.218,.111,.145,[0,.126,.107])
    for(const d of [-1,0,1])m.ball(0x7d301d,[x+d*.081,.965+.008*d,z+.028],.02,.108,.13,[.129,-.267,.034])
    m.ball(0xffbb75,[x+.135,1.048,z-.025],.041,.009,.025,[.1,.24,0])
    for(let i=0;i<8;i++){
      const u=x+.19*cos(i*TAU/8),v=z+.194*sin(i*TAU/8)
      m.ball(i%3?0x548234:0xe63419,[u,.841,v],.056,.032,.046)
    }
  }
  function cup(x:number,z:number){
    ao(x,z,.391,.389,.759)
    m.cyl(0xa85a2c,[x,.864,z],.088,.213,.098)
    for(const h of [.786,.956])m.cyl(navy,[x,h,z],.1,.03)
    m.ring(brass,[x+.114,.875,z],.07,.017)
    m.cyl(0x78331d,[x,.973,z],.078,.005)
    m.ring(ivory,[x,.976,z],.086,.008,[PI/2,0,0])
  }
  meat(-.883,.704)
  cup(-1.444,.874);cup(.678,.767);cup(1.38,.939)
  dish(.072,.786,.34)
  ao(.072,.786,.614,.557,.828)
  for(const d of [-1,1]){
    const z=.786+d*.111
    m.ball(0xe09b45,[.064,.919,z],.254,.096,.112,[0,.17,.041])
    for(const a of [-1,0,1])m.ball(0xffcd77,[.073+a*.083,1.004,z-.01*a],.022,.013,.067,[0,-.418,0])
  }
  for(const a of [-1,0,1])dish(1.09,.635,.193,.793+a*.024)
  for(let i=0;i<4;i++)m.ball(i%2?0xb92f22:0xef9721,[1.09+.085*cos(i*PI/2),.925,.64+.077*sin(i*PI/2)],.072)
  m.ball(0x8db438,[1.078,1.025,.623],.071)
  wood.finish(banquet,'Plateau et tréteaux',timber,true)
  m.finish(banquet,'Repas et couverts',solid,true)
  shadows.finish(banquet,'Ombres de contact',shadowMat,false,false)

  const dustGeometry=new T.BufferGeometry(), dustPos=new T.BufferAttribute(new Float32Array(84*3),3)
  dustGeometry.setAttribute('position',dustPos)
  const dust=new T.Points(dustGeometry,new T.PointsMaterial({color:0xffe6ad,size:.033,map:soft,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending}))
  dust.frustumCulled=false;group.add(dust)
  const steamGeometry=new T.BufferGeometry(),steamPos=new T.BufferAttribute(new Float32Array(12*3),3)
  steamGeometry.setAttribute('position',steamPos)
  const steam=new T.Points(steamGeometry,new T.PointsMaterial({color:0xfff0cc,size:.09,map:soft,transparent:true,opacity:.18,depthWrite:false,blending:T.AdditiveBlending}))
  steam.frustumCulled=false;banquet.add(steam)

  cache.forEach(g=>g.dispose());cache.clear()
  function update(shot:string,progress:number,seconds:number){
    group.visible=shot==='barrel'||shot==='meal'||shot==='dream'
    if(!group.visible)return
    banquet.visible=shot!=='barrel'
    const t=seconds
    sunMat.opacity=.246+.012*sin(t*4.04)+.008*sin(t*6.28+.5)
    beamMat.opacity=.153+.016*sin(t*.614)
    for(let i=0;i<dustPos.count;i++){
      const [x,y]=holes[i%3]
      const f=(t*.027+i*.2113)%1
      dustPos.setXYZ(i,x+1.12*f+.79*sin(t*.347+i*1.553),y+.51-(y+.59)*f+.31*cos(i*2.55+t*.33),-4.55+f*4.36+sin(t*.19+2.01*i)*.694)
    }
    dustPos.needsUpdate=true
    for(let i=0;i<steamPos.count;i++){
      const f=(i*.0833+t*.33)%1
      steamPos.setXYZ(i,-.922+.056*sin(f*9.39+progress*4)+.034*sin(3.9*f+t*1.1),1.035+.26*f,.704+.04*cos(f*3.25))
    }
    steamPos.needsUpdate=true
  }
  update('barrel',0,0)
  return {group,update}
}
