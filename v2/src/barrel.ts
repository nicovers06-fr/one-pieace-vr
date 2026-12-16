import * as T from 'three'

const { PI, sin, cos, abs, sqrt, min, max } = Math
const TAU=2*PI, g=9.81, count=16, rad=.49, height=1.24
const clamp=(x:number)=>max(0,min(1,x))
const smooth=(x:number)=>{const a=clamp(x);return a*a*(3-2*a)}
type Point=[number,number,number]

function painted(size:number,draw:(ctx:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  draw(canvas.getContext('2d')!)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

function grainMap(random:()=>number){
  // Eight hand-coloured strips. The last row of the atlas is plain metal.
  return painted(1024,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,1024,1024)
    for(let n=0;n<8;n++){
      const left=n*128
      c.save();c.beginPath();c.rect(left,0,128,960);c.clip()
      c.fillStyle='#fff9eb';c.fillRect(left,0,128,960)
      for(let j=0;j<93;j++){
        const x=left+random()*128,y=random()*1100-250,h=50+400*random(),d=random()*18-9
        c.fillStyle=j%4?'rgba(75,19,6,.17)':'rgba(255,255,255,.62)'
        c.beginPath();c.moveTo(x,y)
        c.bezierCurveTo(x-d,y+.42*h,x+d,y+.58*h,x+d,y+h)
        c.quadraticCurveTo(x+d*.59+4*random(),y+.59*h,x,y);c.fill()
      }
      for(let k=0;k<(n%3===0?2:1);k++){
        c.save();c.translate(left+31+63*random(),65+((271*n+350*k+random()*88)%806))
        c.rotate(random()*.22-.11)
        c.strokeStyle='rgba(87,38,12,.21)';c.lineWidth=1.8
        for(let l=0;l<4;l++){
          c.beginPath();c.ellipse(0,0,3+l*5,10+l*11,0,0,TAU);c.stroke()
        }
        c.restore()
      }
      const edge=c.createLinearGradient(left,0,left+128,0)
      for(const [t,a] of [[0,.5],[.09,0],[.9,0],[1,.52]])edge.addColorStop(t,'rgba(63,15,2,'+a+')')
      c.fillStyle=edge;c.fillRect(left,0,128,960)
      c.restore()
    }
  })
}

export function createBarrel(){
  const group=new T.Group()
  group.name='Le tonneau à la dérive'
  let seed=217712
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const grain=grainMap(rand)
  const pos:number[]=[],uv:number[]=[],rgb:number[]=[],indices:number[]=[]
  const color=new T.Color()
  // Keep the entire barrel in one draw. Each rigid piece owns its own
  // contiguous slice of vertices, including its rivets and hoop segments.
  function face(a:Point,b:Point,c:Point,d:Point,col:number,strip=-1,u=0,v=0,w=1,h=1){
    const i=pos.length/3
    pos.push(...a,...b,...c,...d)
    color.setHex(col)
    for(let j=0;j<4;j++)rgb.push(color.r,color.g,color.b)
    if(strip<0)uv.push(.5,.025,.5,.025,.5,.025,.5,.025)
    else{
      const x=(strip%8+.018+.964*u)/8, y=.072+.922*v
      const x2=x+.964*w/8,y2=y+.922*h
      uv.push(x,y,x2,y,x2,y2,x,y2)
    }
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function stud(y:number,z:number,r:number,depth:number,outer:number,inner:number,sides=8){
    const p=(a:number,s:number,d:number):Point=>[r*s*cos(a),y+r*s*sin(a),z+d]
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides,b=(i+1)*TAU/sides
      face(p(a,1,0),p(b,1,0),p(b,.74,depth),p(a,.74,depth),outer)
      face(p(a,.74,depth),p(b,.74,depth),p(0,0,depth),p(0,0,depth),inner)
    }
  }
  // Final x, z, yaw. Leave the actors' marks and the back wall clear.
  const landings:Point[]=[
    [.21,2,-.07],[.87,1.77,.38],[1.59,1.73,.83],[2.1,.93,1.53],
    [1.6,.28,1.64],[2.25,-.61,1.3],[1.17,-.83,2.35],[.86,-1.5,1.84],
    [-.2,-1.18,4.35],[-1.52,-1.55,4.63],[-1.25,-.79,4.58],[-1.12,.25,4.61],
    [-1.5,.61,4.73],[-2,.98,4.6],[-1.73,1.76,5.14],[-.55,1.77,5.61],
    [-2.49,-.05,-.47],[.91,-.17,.44],[-1.36,2.54,.09],[1.83,2.38,-.48],
    [-2.51,1.25,-.19],[1.52,.6,.09],
  ]
  const pieces:{
    start:number,end:number,lid:boolean,angle:number,z:number,
    spin:number,land:number,base:number,tumble:number
  }[]=[]
  function piece(start:number,lid:boolean,angle:number,z:number){
    // Keep the front staves below the faces and out of the viewer's way.
    const speed=lid?5.79+rand()*.55:sin(angle)<-.67?.64+rand()*.21:2.17+rand()*2.37-1.41*max(0,cos(angle))
    const spin=lid?(rand()<.5?1:-1)*TAU:PI*(.5+(speed>2.65?1:0))
    const base=lid?.016:spin>PI?.094:angle===0?.072:.042
    const launch=lid?1.202:height/2
    const land=(speed+sqrt(speed*speed+2*g*(launch-base)))/g
    pieces.push({start,end:pos.length/3,lid,angle,z,spin,land,base,tumble:(rand()-.5)*1.6})
  }
  const oak=[0xcf7832,0xe29b47,0xb85d2a,0xd78b3c,0xcf712c,0xe29b47,0xbf692d]
  const profile=(h:number)=>.436+.084*sin(PI*h/height)
  for(let n=0;n<count;n++){
    const start=pos.length/3,angle=n*TAU/count
    const side=PI/count-.002
    const point=(a:number,y:number,d=0):Point=>[(profile(y)+d)*sin(a),y-height/2,(profile(y)+d)*cos(a)-rad]
    const levels=[0,.033,.115,.189,.298,.421,.56,.681,.81,.942,1.05,1.13,1.202,height]
    // Bowed staves with a recessed inner face and individually bevelled edges.
    for(let i=1;i<levels.length;i++){
      const lo=levels[i-1],hi=levels[i]
      for(const s of [-1,1]){
        const a=s*side,b=s*(side-.01)
        face(point(a,lo,-.032),point(a,lo,-.006),point(a,hi,-.006),point(a,hi,-.032),0x6a2c19)
        face(point(a,lo,-.006),point(b,lo),point(b,hi),point(a,hi,-.006),s===-1?0xf9bd69:0x99512c)
      }
      for(let j=0;j<2;j++){
        const a=(j-1)*(side-.01),b=j*(side-.01)
        face(point(a,lo),point(b,lo),point(b,hi),point(a,hi),oak[n%7],n,j*.5,lo/height,.5,(hi-lo)/height)
      }
      face(point(side,lo,-.032),point(-side,lo,-.032),point(-side,hi,-.032),point(side,hi,-.032),0x8b4526,n,0,lo/height,1,(hi-lo)/height)
    }
    for(const y of [0,height]){
      face(point(-side,y,-.032),point(side,y,-.032),point(side,y,-.006),point(-side,y,-.006),0xd69648)
    }
    for(const center of [.121,.38,.86,1.119]){
      const w=center<.2||center>1?.044:.037
      const rows=[[center-w-.008,-.002],[center-w,.012],[center-w+.008,.016],[center+w-.008,.016],[center+w,.013],[center+w+.007,-.002]]
      for(let j=1;j<rows.length;j++){
        const [h1,r1]=rows[j-1],[h2,r2]=rows[j]
        for(let k=0;k<2;k++){
          const a=(k-1)*PI/count,b=k*PI/count
          face(point(a,h1,r1),point(b,h1,r1),point(b,h2,r2),point(a,h2,r2),[0,0x211c23,0x293340,0x354357,0x779095,0x44444a][j])
        }
      }
      stud(center-height/2,profile(center)-rad+.014,.017,.007,0x895025,0xe6a24e)
    }
    if(n===0){
      stud(0,.026,.076,.02,0x76361b,0xf5c079,14)
      stud(0,.045,.058,.025,0xae602a,0xd58a4a,14)
    }
    piece(start,false,angle,rad)
  }
  for(let n=0;n<6;n++){
    const start=pos.length/3,z=(n-2.5)*.135
    const point=(u:number,v:number,y:number):Point=>{
      const dz=(u-.5)*.132
      return [(v*2-1)*sqrt(max(0,.416**2-(z+dz)**2)),y,dz]
    }
    for(let j=0;j<7;j++){
      const a=j/7,b=(j+1)/7
      for(const y of [-.016,.016])face(point(a,0,y),point(b,0,y),point(b,1,y),point(a,1,y),oak[(n+3)%7],n,a,0,b-a)
      for(const v of [0,1])face(point(a,v,-.016),point(b,v,-.016),point(b,v,.016),point(a,v,.016),0x9c572c)
    }
    for(const a of [0,1])face(point(a,0,-.016),point(a,1,-.016),point(a,1,.016),point(a,0,.016),0x90512b)
    piece(start,true,0,z)
  }

  const geo=new T.BufferGeometry()
  const position=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',position)
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  const normal=geo.getAttribute('normal') as T.BufferAttribute
  normal.setUsage(T.DynamicDrawUsage)
  const origNormals=new Float32Array(normal.array)
  const shell=new T.Mesh(geo,new T.MeshLambertMaterial({map:grain,vertexColors:true,side:T.DoubleSide}))
  shell.name='Douelles en chêne et cerclages'
  shell.castShadow=shell.receiveShadow=true
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),3.7)
  const rocking=new T.Group()
  group.add(rocking);rocking.add(shell)
  const bottom=new T.Mesh(new T.CylinderGeometry(.426,.426,.027,32),new T.MeshLambertMaterial({color:0x8e4824}))
  bottom.position.y=.013;rocking.add(bottom)
  const fuzzy=painted(128,c=>{
    const radial=c.createRadialGradient(64,64,0,64,64,64)
    radial.addColorStop(0,'rgba(255,255,255,1)')
    radial.addColorStop(.58,'rgba(255,255,255,.64)')
    radial.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=radial;c.fillRect(0,0,128,128)
  })
  const contact=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({color:0x371722,map:fuzzy,transparent:true,opacity:.46,depthWrite:false}),pieces.length+1)
  contact.frustumCulled=false
  group.add(contact)
  const dummy=new T.Object3D()
  dummy.scale.set(1.48,1,1.43);dummy.position.y=.005;dummy.updateMatrix();contact.setMatrixAt(0,dummy.matrix)
  const temp=new T.Vector3(),turn=new T.Quaternion(),euler=new T.Euler()
  function pose(t:number){
    contact.count=t===0?1:pieces.length+1
    pieces.forEach((s,i)=>{
      const f=clamp(t/s.land),bounce=max(0,t-s.land)
      const loss=.2*sin(PI*clamp(bounce/.24))+.052*sin(PI*clamp((bounce-.24)/.11))
      const [endX,endZ,endYaw]=landings[i]
      const reach=.95*f+(s.lid?.87:.19)*f*(1-f)+.05*smooth(bounce/.28)
      const yaw=s.angle+(endYaw-s.angle)*reach
      const startY=s.lid?1.202:height/2
      const y=startY+(s.base-startY)*f+.5*g*s.land*s.land*f*(1-f)+loss
      const x=s.z*sin(s.angle)*(1-reach)+endX*reach
      const z=s.z*cos(s.angle)*(1-reach)+endZ*reach
      turn.setFromEuler(euler.set(s.spin*f+.38*loss,yaw,sin(PI*f)*s.tumble,'YXZ'))
      for(let j=s.start;j<s.end;j++){
        temp.fromArray(pos,j*3).applyQuaternion(turn)
        position.setXYZ(j,temp.x+x,temp.y+y,temp.z+z)
        temp.fromArray(origNormals,j*3).applyQuaternion(turn)
        normal.setXYZ(j,temp.x,temp.y,temp.z)
      }
      dummy.position.set(x,.004,z);dummy.rotation.set(0,yaw,0)
      const extent=clamp(1.07-y)
      dummy.scale.set((s.lid?1.1:.51)*extent,1,(s.lid?.42:1.75)*extent)
      dummy.updateMatrix();contact.setMatrixAt(i+1,dummy.matrix)
    })
    position.needsUpdate=normal.needsUpdate=contact.instanceMatrix.needsUpdate=true
  }

  // Bursts are in world space so the binocular view keeps its parallax.
  const burst=new T.Group()
  burst.name='Éclats et poussière'
  group.add(burst)
  const chips=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({transparent:true}),78)
  chips.frustumCulled=false;burst.add(chips)
  const specs=Array.from({length:chips.count},(_,i)=>{
    chips.setColorAt(i,color.setHex([0xffc362,0xae5321,0xe98829,0xffdc98,0xffeee0][i%5]))
    const a=rand()*TAU
    return {dx:cos(a),dz:sin(a),h:rand()*.78+.35,v:2.62+rand()*4.19,speed:1.55+rand()*2.38,size:.009+rand()*.024}
  })
  const clouds=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}),28)
  clouds.frustumCulled=false;burst.add(clouds)
  const smoke=Array.from({length:clouds.count},(_,i)=>{
    const a=i*TAU/clouds.count
    clouds.setColorAt(i,color.setHex([0xffda86,0xffe6af,0xfff9df][i%3]))
    return {dx:cos(a),dz:sin(a),h:.17+rand()*.38,r:.12+rand()*.21}
  })
  const raysGeo=new T.BufferGeometry(),vertices:number[]=[],colors:number[]=[]
  for(let i=0;i<30;i++){
    const a=TAU*(i+.33*rand())/30
    const radius=.49+rand()*.43,length=.42+rand()*1.08,width=.016+rand()*.046
    const z=-.21-.53*rand()
    const ray=(r:number,w:number,col:number)=>{
      vertices.push(r*cos(a)+w*sin(a),r*sin(a)-w*cos(a),z*r)
      color.setHex(col);colors.push(color.r,color.g,color.b)
    }
    const tip=i%3?0xffbb39:0xfffafd
    for(const side of [-1,1]){
      ray(radius,side*width,tip);ray(radius+length,0,tip);ray(radius+.13,0,0xfffbcd)
    }
  }
  raysGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  raysGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const rays=new T.Mesh(raysGeo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false}))
  rays.position.set(0,1.12,-.22);rays.renderOrder=3;burst.add(rays)
  function showBurst(t:number){
    rays.visible=t<.71
    rays.scale.setScalar(.32+.99*(1-Math.exp(-4.2*t)))
    rays.material.opacity=1-smooth((t-.18)/.53)
    clouds.visible=t<.77
    clouds.material.opacity=.69*(1-smooth((t-.16)/.61))
    smoke.forEach((s,i)=>{
      const r=.446+1.68*(1-Math.exp(-2.01*t))
      dummy.position.set(s.dx*r,s.h+.57*t,s.dz*r)
      dummy.rotation.set(0,i,0)
      dummy.scale.setScalar(s.r*(.38+.81*smooth(t/.21))*(1-smooth((t-.36)/.47)))
      dummy.updateMatrix();clouds.setMatrixAt(i,dummy.matrix)
    })
    clouds.instanceMatrix.needsUpdate=true
    chips.material.opacity=1-smooth((t-.66)/.91)
    specs.forEach((s,i)=>{
      const r=.42+s.speed*(1-Math.exp(-1.28*t))*.78
      const bounce=(s.v+sqrt(s.v*s.v+2*g*s.h))/g
      const y=t<bounce?s.h+t*(s.v-.5*g*t):.025+.188*sin(PI*clamp((t-bounce)/.39))
      dummy.position.set(s.dx*r,y,s.dz*r)
      dummy.rotation.set(11*t+i,8*t,4*t+i*.23)
      dummy.scale.set(s.size*.51,s.size*3.1,s.size)
      dummy.updateMatrix();chips.setMatrixAt(i,dummy.matrix)
    })
    chips.instanceMatrix.needsUpdate=true
  }
  let last=-1
  function update(progress:number,_seconds:number){
    const t=max(0,(progress-.42)*14)
    // All transforms are analytical, including the rebounds. Seeking the
    // timeline backwards restores the exact state without a physics reset.
    if(t!==last&&min(t,last)<1.86)pose(t)
    last=t
    const shake=(p:number)=>{
      const dt=14*(progress-p)
      return dt<=0||dt>=.649?0:Math.exp(-5.3*dt)*sin(32*dt)*sin(PI*clamp((.649-dt)/.23)*.5)
    }
    const j=.101*shake(.16)-.144*shake(.28)+.168*shake(.36)
    rocking.rotation.set(j*.42,0,j)
    rocking.position.y=.451*abs(j)
    contact.visible=progress>0
    burst.visible=progress>=.42&&t<1.57
    if(burst.visible)showBurst(t)
  }
  update(0,0)
  return {group,update}
}
