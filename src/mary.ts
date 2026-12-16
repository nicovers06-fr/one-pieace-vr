import * as THREE from 'three'

type Point = [number, number, number]
const pi = Math.PI
const vec = (p: Point) => new THREE.Vector3(...p)
const shift = ([x,y,z]: Point, dy: number): Point => [x,y+dy,z]
const lerp = (a: Point, b: Point, t: number): Point =>
  [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]

/** Build static details directly into one indexed, vertex-painted mesh per assembly. */
class Joinery {
  readonly group = new THREE.Group()
  private vertices: number[] = []
  private faces: number[] = []
  private rgb: number[] = []
  private colors = new Map<number, THREE.Color>()
  private block = new THREE.BoxGeometry()
  private post = new THREE.CylinderGeometry(1,1,1,6)
  private cord = new THREE.CylinderGeometry(1,1,1,3,1,true)
  private column = new THREE.CylinderGeometry(1,1,1,16)
  private bead = new THREE.SphereGeometry(1,7,5)
  private hoop = new THREE.TorusGeometry(1,.13,5,16)
  private yAxis = new THREE.Vector3(0,1,0)
  private v = new THREE.Vector3()
  private mat = new THREE.Matrix4()
  private paint(color: number) {
    if (!this.colors.has(color)) this.colors.set(color,new THREE.Color(color))
    return this.colors.get(color)!
  }
  private draw(g: THREE.BufferGeometry, color: number, p: Point, scale: Point, q: THREE.Quaternion) {
    const n = this.vertices.length / 3
    const rgb = this.paint(color)
    this.mat.compose(vec(p),q,vec(scale))
    const pos = g.getAttribute('position')
    for(let i=0;i<pos.count;i++) {
      const v = this.v.fromBufferAttribute(pos,i).applyMatrix4(this.mat)
      this.vertices.push(v.x,v.y,v.z)
      this.rgb.push(rgb.r,rgb.g,rgb.b)
    }
    const idx=g.index!
    for (let i=0;i<idx.count;i++) this.faces.push(n+idx.getX(i))
  }
  quad(color: number,a: Point,b: Point,c: Point,d: Point) {
    const n=this.vertices.length/3, rgb=this.paint(color)
    this.vertices.push(...a,...b,...c,...d)
    for (let i=0;i<4;i++) this.rgb.push(rgb.r,rgb.g,rgb.b)
    this.faces.push(n,n+1,n+2,n+2,n+3,n)
  }
  box(color: number,p: Point,scale: Point,rotation: Point=[0,0,0]) {
    this.draw(this.block,color,p,scale,new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)))
  }
  ball(color: number,p: Point,r: number,scale: Point=[1,1,1]) {
    this.draw(this.bead,color,p,[r*scale[0],r*scale[1],r*scale[2]], new THREE.Quaternion())
  }
  ring(color: number,p: Point,r: number,rotation: Point=[0,0,0]) {
    this.draw(this.hoop,color,p,[r,r,r],new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)))
  }
  rod(color: number,a: Point,b: Point,r: number,round=false) {
    const dir=vec(b).sub(vec(a))
    const length=dir.length()
    if (length<.0001) return
    this.draw(round?this.column:r<.063?this.cord:this.post,color,lerp(a,b,.5),
      [r,length,r],new THREE.Quaternion().setFromUnitVectors(this.yAxis,dir.normalize()))
  }
  finish(name: string) {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.vertices,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))
    mesh.name=name
    mesh.receiveShadow=true
    this.group.add(mesh)
    this.vertices=[]
    this.faces=[]
    this.rgb=[]
  }
}
const cream=0xfff3d9, ivory=0xfffdf1, walnut=0x613326, shadow=0x3c2427,
  brass=0xe6982b, gold=0xffcf5a, teak=0xb8602f, yellow=0xf5ab33, red=0xd84233,
  navy=0x16465b, sea=0x2a8793, glass=0x235669, cord=0x4c3833
const sides=[-1,1]

/** Half-breadth of the hull at deck height, with a round stern and fine entry. */
function beam(x:number) {
  if(x < -8) return 7.5*Math.sqrt(Math.max(0,1-((-x-8)/20)**3.6))
  if(x > 8) return 7.5*Math.max(0,1-((x-8)/20)**2.32)
  return 7.5
}

function hull(j:Joinery) {
  const edge=(x:number,y:number,s:number,lip=0):Point => {
    const h=Math.min(-y/3.3,1.8)
    return [x*(1-.025*h-.018*h*h),y,s*(beam(x)*(1-.05*h-.19*h*h)+lip)]
  }
  const rings:[number,number,number][]=[
    [0,0,walnut],[-.1,.07,brass],[-.18,.07,gold],[-.25,0,shadow],
    [-.4,0,teak],[-.49,.045,gold],[-.56,0,yellow],[-.91,0,0xfab93d],
    [-1.25,0,yellow],[-1.60,0,0xeca330],[-1.95,0,teak],[-2.06,.08,shadow],
    [-2.26,.08,brass],[-2.36,0,0x874325],[-2.77,0,0x69332a],
    [-2.94,0,0x293f4c],[-3.4,0,0x20303a],[-5,0,shadow],[-6.3,0,shadow],
  ]
  const stops=Array.from({length:89},(_,i)=>-28*Math.cos(pi*i/88))
  for(let i=0;i<stops.length-1;i++) {
    const x=stops[i], u=stops[i+1]
    for(const s of sides) {
      rings.slice(0,-1).forEach(([h,r,c],k)=>{
        const [h1,r1]=rings[k+1]
        j.quad(c,edge(x,h,s,r),edge(u,h,s,r),edge(u,h1,s,r1),edge(x,h1,s,r1))
      })
    }
    j.quad(shadow,edge(x,-6.3,-1),edge(x,-6.3,1),edge(u,-6.3,1),edge(u,-6.3,-1))
  }
  for(const s of sides) for(let x=-25;x<24;x+=2) {
    const p=edge(x,-1.23,s,.04)
    const a=-Math.atan2(s*(beam(x+.05)-beam(x-.05)),.1)
    const q=(d:number):Point=>[p[0]+s*d*Math.sin(a),p[1],p[2]+s*d*Math.cos(a)]
    j.rod(shadow,q(-.09),q(.075),.388,true)
    j.rod(glass,q(.077),q(.092),.315,true)
    j.ring(gold,q(.096),.34,[0,a,0])
    j.box(0x86c3c6,shift(q(.1),.115),[.36,.055,.014],[0,a,0])
  }
  j.finish('Lady Mary · bordés et hublots')
}

// Clipped individual boards give the decks real seams without a texture dependency.
function boards(j:Joinery,y:number) {
  const top=y>0
  const colors=[0xd99558,0xdfa068,0xe3aa6d,0xe6a765,0xe9b175,0xe4aa74]
  const limits=(z:number):Point=>{
    const f=Math.abs(z)/7.5
    return top?[-8,y,8]:[-8-20*(1-f*f)**(1/3.6),y,8+20*(1-f)**(1/2.32)]
  }
  const strip=(z:number,b:number,x:number,u:number,c:number,h:number)=>{
    const [l,,r]=limits(z), [ll,,rr]=limits(b)
    const clip=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v))
    j.quad(c,[clip(x,l,r),h,z],[clip(x,ll,rr),h,b],[clip(u,ll,rr),h,b],[clip(u,l,r),h,z])
  }
  for(let i=0;i<50;i++) {
    const z=(i-25)*.3
    strip(z,z+.3,-28,28,walnut,y-.012)
    for(let k=0;k<11;k++) {
      const x=-34+k*6+(i*3%7)*.8
      const u=x+5.986
      if(x>limits(z)[2]+2||u<limits(z)[0]-2) continue
      strip(z+.006,z+.294,x,u,colors[(i*13+k*7+Math.floor(i/3))%colors.length],y)
    }
  }
}

function rail(j:Joinery,points:Point[],height=1.05) {
  points.forEach((p,i)=>{
    j.rod(cream,p,shift(p,height),.07)
    j.rod(walnut,p,shift(p,.16),.116)
    j.rod(brass,shift(p,height-.18),shift(p,height-.08),.09)
    if(i===0||i===points.length-1) j.ball(gold,shift(p,height+.085),.108)
    if(!i) return
    const prev=points[i-1]
    j.rod(walnut,shift(prev,height),shift(p,height),.085)
    j.rod(cream,shift(prev,height*.48),shift(p,height*.48),.045)
    j.rod(cream,shift(prev,.055),shift(p,.055),.062)
    const mid=lerp(prev,p,.5)
    j.rod(cream,mid,shift(mid,height),.036)
  })
}

function stair(j:Joinery,s:number,z:number) {
  for(let i=0;i<24;i++) {
    const x=s*(14-(i+.5)*.25)
    j.box(teak,[x,.2*i+.15,z],[.275,.1,1.84])
    j.box(walnut,[x,.2*i+.045,z],[.22,.11,1.78])
    j.box(gold,[x+.13*s,.2*i+.165,z],[.025,.045,1.84])
  }
  for(const d of sides) {
    const a:Point=[s*14,.03,z+.86*d], b:Point=[s*8,4.83,z+.86*d]
    j.rod(walnut,a,b,.16)
    rail(j,Array.from({length:7},(_,i)=>lerp(a,b,i/6)),.95)
  }
}

function decks(j:Joinery) {
  boards(j,0)
  boards(j,4.81)
  for(const s of sides) {
    j.box(walnut,[0,4.69,s*7.5],[16,.24,.24])
    j.box(gold,[0,4.69,s*7.63],[16,.068,.04])
    j.box(walnut,[s*8,4.7,0],[.18,.22,15])
    rail(j,Array.from({length:15},(_,i)=>[-7.91+i*15.82/14,4.8,s*7.37]))
    rail(j,Array.from({length:8},(_,i)=>[7.91*s,4.8,-4.14+i*8.28/7]))
    for(const side of sides) {
      stair(j,s,5*side)
      rail(j,[[7.91*s,4.8,side*5.86],[7.91*s,4.8,side*7.37]])
      const points:Point[]=[]
      for(let i=0;i<=19;i++){
        const t=i/19
        const x=side>0?8+19.85*t:-8-19.85*Math.sin(pi*.5*t)
        points.push([x,0,s*(beam(x)-.105)])
      }
      points.push([side*27.93,0,0])
      rail(j,points)
    }
  }
  for(const x of [-23,-14,14,22]) for(const s of sides) {
    const z=(beam(x)-.68)*s
    j.box(shadow,[x,.045,z],[.86,.09,.43])
    for(const d of sides) {
      const p:Point=[x+d*.23,0,z]
      j.rod(navy,p,shift(p,.43),.115)
      j.rod(brass,shift(p,.38),shift(p,.47),.155)
    }
  }
  j.finish('Lady Mary · ponts et escaliers')
}

function cabin(j:Joinery,x:number,y:number,w:number,d:number,h:number) {
  const mid=y+h*.5
  j.box(cream,[x,mid,0],[w,h,d])
  j.box(walnut,[x,y+.14,0],[w+.18,.28,d+.18])
  j.box(teak,[x,y+.54,0],[w+.04,.56,d+.04])
  j.box(brass,[x,y+.86,0],[w+.16,.085,d+.16])
  for(const s of sides) {
    const z=s*(d*.5+.055)
    const n=Math.floor(w/1.26)
    for(let i=0;i<n;i++) {
      const u=x-w/2+w*(i+.5)/n
      j.box(walnut,[u,mid+.32,z],[1.04,1.48,.1])
      j.box(glass,[u,mid+.32,z+.061*s],[.86,1.28,.05])
      j.box(sea,[u,mid+.72,z+.09*s],[.86,.44,.038])
      j.box(cream,[u,mid+.32,z+.1*s],[.06,1.35,.04])
      j.box(cream,[u,mid+.48,z+.1*s],[.95,.064,.04])
      j.box(walnut,[u,mid-.405,z+.08*s],[1.13,.098,.28])
    }
    const u=x+w*.5*s
    j.box(walnut,[u+.05*s,y+1.23,0],[.16,2.46,1.65])
    j.box(teak,[u+.14*s,y+1.17,0],[.08,2.34,1.38])
    for(const a of sides) {
      j.box(glass,[u+.19*s,y+1.72,.315*a],[.055,.68,.53])
      j.box(0x964527,[u+.19*s,y+.75,.315*a],[.055,1,.53])
      j.ball(gold,[u+.26*s,y+1.1,.11*a],.076)
      j.box(walnut,[u,mid,d*.5*a],[.2,h,.2])
      j.box(navy,[u+.04*s,mid+.32,1.6*a],[.08,1.22,.84])
      j.box(0x519cac,[u+.095*s,mid+.58,1.6*a],[.04,.59,.65])
      j.box(cream,[u+.12*s,mid+.32,1.6*a],[.03,.04,.82])
    }
  }
  j.box(walnut,[x,y+h-.02,0],[w+.66,.23,d+.66])
  j.box(gold,[x,y+h+.09,0],[w+.71,.085,d+.71])
  j.box(navy,[x,y+h+.19,0],[w+.6,.16,d+.6])
  j.box(sea,[x,y+h+.31,0],[w+.22,.1,d+.22])
}

// Trim sits outside the separate interior mesh. Keep its three apertures open.
function gallery(j:Joinery) {
  function compass(x:number,z:number,sign:number) {
    const y=2.41
    j.rod(walnut,[x,y,z],[x,y,z+.065*sign],.942,true)
    j.rod(navy,[x,y,z+.07*sign],[x,y,z+.088*sign],.872,true)
    j.ring(gold,[x,y,z+.091*sign],.83)
    for(let i=0;i<8;i++) {
      const spoke=(a:number,r:number):Point=>[x+Math.sin(a)*r,y+Math.cos(a)*r,z+.106*sign]
      const a=i*pi/4
      const center:Point=[x,y,z+.146*sign]
      const tip=spoke(a,i%2===0?.728:.499)
      j.quad(cream,tip,spoke(a+.39,.244),center,center)
      j.quad(brass,tip,spoke(a-.39,.244),center,center)
    }
    j.ball(gold,[x,y,z+.15*sign],.138,[1,1,.62])
  }
  for(const s of sides) {
    // Mouldings and gold-capped pilasters flanking the glazed gallery.
    for(const x of [3.04,7.88]) {
      j.box(walnut,[s*x,2.29,7.46],[.221,4.58,.184])
      j.box(teak,[s*x,2.31,7.57],[.11,4.12,.052])
      for(const h of [.28,1.15,3.54,4.37]) j.box(gold,[s*x,h,7.51],[.292,.136,.245])
    }
    compass(s*5.45,7.403,1)
    compass(s*6.264,-7.457,-1)
    for(const z of [-4.33,4.33]) {
      j.box(walnut,[s*7.987,.11,z],[.1,.22,6.03])
      j.box(brass,[s*7.993,1.10,z],[.115,.091,6.09])
      j.box(teak,[s*7.984,3.69,z],[.104,.162,6.1])
      for(const a of [-1,1]) {
        const d=z+1.49*a
        j.rod(shadow,[s*7.947,2.43,d],[8.014*s,2.43,d],.61,true)
        j.rod(glass,[8.016*s,2.43,d],[8.048*s,2.43,d],.496,true)
        j.ring(gold,[8.061*s,2.43,d],.514,[0,pi/2,0])
        j.box(0x75b9be,[8.058*s,2.57,d],[.02,.083,.696])
      }
    }
    j.box(teak,[s*8.009,3.69,0],[.102,.162,2.52])
    j.box(walnut,[s*8.01,4.408,0],[.155,.32,15.03])
    j.box(gold,[s*8.092,4.45,0],[.06,.08,15.06])
    for(const z of [-1.262,1.262]) {
      j.box(teak,[s*8.046,1.58,z],[.147,3.16,.183])
      j.box(gold,[s*8.047,2.97,z],[.196,.173,.221])
    }
    j.box(walnut,[s*8.072,3.19,0],[.23,.23,2.86])
    for(const z of [-7.48,7.46]) {
      j.box(walnut,[s*7.944,2.28,z],[.216,4.56,.228])
      j.box(brass,[s*7.944,.223,z],[.25,.211,.214])
    }
    j.box(walnut,[0,4.449,7.474*s],[16,.267,.195])
    j.box(brass,[0,4.29,7.487*s],[16,.067,.21])
    j.box(walnut,[0,.162,7.48*s],[16,.322,.2])
    j.box(gold,[0,.294,7.49*s],[16,.062,.214])
  }
  j.box(walnut,[0,3.446,7.453],[16,.136,.147])
  j.box(brass,[0,3.522,7.466],[16,.042,.17])
  j.box(walnut,[0,1.148,7.455],[16,.136,.179])
  j.box(gold,[0,1.224,7.47],[16,.048,.193])
  for(let n=-2;n<=2;n++) {
    j.box(teak,[n*.985,2.32,7.406],[.108,2.246,.065])
  }
  j.box(teak,[0,2.477,7.433],[6.05,.098,.068])
}

function promenade(j:Joinery) {
  gallery(j)
  cabin(j,-4.32,4.8,5.75,5.1,3.04)
  cabin(j,-21,0,6.8,7.3,3.4)
  // Vents on the gallery roof.
  for(const x of [-5.7,-3.45]) for(const z of [-1.32,1.32]) {
    j.rod(brass,[x,8.15,z],[x,8.88,z],.21)
    j.rod(brass,[x,8.83,z],[x+.44,8.83,z],.24)
    j.ball(brass,[x,8.83,z],.234)
    j.rod(red,[x+.44,8.83,z],[x+.46,8.83,z],.223)
    j.ring(gold,[x+.46,8.83,z],.24,[0,pi/2,0])
  }
  for(const s of sides) {
    // Benches on the upper promenade and on the forecastle.
    for(const [x,y,z] of [[-5,4.8,s*5.68],[5.48,4.8,s*5.20],[19.4,0,s*3.63],[-20,0,s*4.75]]) {
      for(let i=0;i<4;i++) {
        j.box(teak,[x,y+.52,z-.24+.16*i],[2.28,.085,.142])
        j.box(teak,[x,y+.65+.145*i,z+(.27+.029*i)*s],[2.28,.121,.07],[s*.19,0,0])
      }
      for(const d of sides) {
        const u=x+.9*d
        j.rod(navy,[u,y,z+.25*s],[u,y+1.15,z+.45*s],.05)
        j.rod(navy,[u,y,z-.2*s],[u,y+.73,z-.2*s],.05)
        j.rod(brass,[u,y+.73,z-.25*s],[u,y+.73,z+.37*s],.05)
        j.box(navy,[u,y+.444,z],[.105,.075,.63])
      }
    }
    for(const [x,y,z] of [[-21,0,5.52],[-14.5,0,6.15],[14.5,0,6.15],[20,0,4.48],[6.4,4.8,6.45],[-6.4,4.8,6.45]]) {
      const p:Point=[x,y,z*s]
      j.rod(navy,p,shift(p,2.25),.068)
      j.rod(navy,p,shift(p,.36),.138)
      j.rod(brass,shift(p,2.02),shift(p,2.19),.167)
      j.ball(0xffe6a8,shift(p,2.39),.235,[1,1.25,1])
      j.rod(navy,shift(p,2.59),shift(p,2.69),.23)
      j.ball(gold,shift(p,2.73),.087)
    }
  }
  j.finish('Lady Mary · promenade')
}

/** Convex canvas with sewn gores, a golden foot and scalloped hem. */
function sail(j:Joinery,x:number,low:number,high:number,half:number,slope:number) {
  function sheet(s:number,t:number):Point {
    const z=half*s*(1-.17*t)
    const belly=Math.sin(pi*t)*(1-.62*s*s)
    const fluting=.036*Math.cos(s*pi*8)*Math.sin(pi*t)
    return [x+.21+z*slope+belly*half*.30+fluting,
      low+(high-low)*t+(1-t)*(1-s*s)*.56,z]
  }
  const strata=[0,.019,.05,.077,.14,.23,.33,.44,.55,.65,.76,.86,.94,.98,1]
  for(let i=0;i<32;i++) {
    const a=i/16-1,b=(i+1)/16-1
    for(let k=1;k<strata.length;k++) {
      const t=strata[k-1],u=strata[k]
      let c=Math.floor(i/4)%2===0?0xffefca:0xfff6d9
      if(k===1||k===14)c=0xba722c
      else if(k===2||k===4)c=0xf5bd50
      else if(i===0||i===31)c=0xf2d393
      j.quad(c,sheet(a,t),sheet(a,u),sheet(b,u),sheet(b,t))
      if(i%4===0) j.rod(0xcba569,sheet(a,t),sheet(a,u),.013)
    }
    j.rod(0xb98a56,sheet(a,0),sheet(b,0),.026)
  }
  const yard=(z:number):Point=>[x+.19+z*slope,high+.11,z]
  j.rod(walnut,yard(-half*.97),yard(half*.97),.13,true)
  for(const s of sides) {
    j.rod(brass,yard(s*half*.91),yard(s*half*.974),.143)
    j.rod(cord,yard(s*half*.9),[x,high+1.53,0],.028)
    j.rod(cord,sheet(s,0),[x,low-1,0],.032)
    j.rod(cord,sheet(s,0),yard(s*half*.84),.038)
  }
}

function mast(j:Joinery,x:number,floor:number,low:number,top:number,half:number,slope:number) {
  const pos=(h:number):Point=>[x,h,0]
  const split=low+(top-low)*.5
  j.rod(walnut,pos(floor),pos(split),.33,true)
  j.rod(teak,pos(split),pos(top),.217,true)
  j.rod(teak,pos(floor),pos(floor+.47),.59,true)
  j.rod(gold,pos(floor+.41),pos(floor+.55),.62,true)
  j.rod(shadow,pos(floor+.55),pos(floor+1),.43,true)
  for(let i=0;i<6;i++) j.ring(0xd19a58,pos(floor+1.04+i*.089),.365,[pi/2,0,0])
  for(const y of [low,split-.5,split+.5,top-1.6]) {
    j.rod(brass,pos(y-.085),pos(y+.085),y<split?.375:.264)
  }
  j.ball(gold,pos(top+.08),.255)
  sail(j,x,low,split-.62,half,slope)
  sail(j,x,split+.7,top-2.25,half*.74,slope)
  for(const s of sides) {
    const z=s*(x < -10 ? 6.31 : x>10 ? 5.1 : 6.77)
    // Keep shrouds on the aft side of the tilted sail plane.
    const base=x+z*slope
    const a:Point=[base-1.36,floor,z], b:Point=[base+.02,floor,z]
    const end:Point=[x,split-.75,0]
    for(let i=0;i<=4;i++) {
      const p=lerp(a,b,i/4)
      j.rod(cord,p,end,.034)
      j.rod(walnut,p,shift(p,.29),.105)
      j.rod(brass,shift(p,.24),shift(p,.31),.109)
    }
    for(let y=floor+.44;y<split-2;y+=.43) {
      const t=(y-floor)/(end[1]-floor)
      j.rod(0x876049,lerp(a,end,t),lerp(b,end,t),.022)
    }
    j.rod(cord,[base-1.42,floor,z],pos(top-.43),.034)
    j.rod(cord,[base,floor,z],pos(top-.43),.031)
  }
  // Split-tail pennant with two curved profiles.
  function pennant(t:number,side:number):Point {
    return [x-3.5*t+Math.abs(side)*(-.63*t**4),top-.78+.149*Math.sin(5.5*t)+side*(.56-.165*t),.36*Math.sin(7*t)]
  }
  for(let i=0;i<16;i++) {
    const a=i/16,b=(i+1)/16
    for(const s of sides) {
      j.quad(i===3?gold:red,pennant(a,0),pennant(a,s),pennant(b,s),pennant(b,0))
    }
  }
}

function rig(j:Joinery) {
  mast(j,-15.4,0,5.64,19.65,7.26,-.23)
  mast(j,1.58,4.8,9.24,27.32,8.48,-.41)
  mast(j,17.1,0,5.65,22.37,7.64,-.27)
  const points:Point[]=[[-27.55,1.8,0],[-15.4,18.3,0],[1.58,26,0],[17.1,22.28,0],[27.73,2.1,0]]
  const fabric=[red,gold,sea,ivory]
  for(let n=1;n<points.length;n++) {
    const a=points[n-1],b=points[n]
    const profile=(t:number):Point=>shift(lerp(a,b,t),-(n===4?.65:4.9)*t*(1-t))
    const count=Math.floor(vec(a).distanceTo(vec(b))/.74)
    for(let i=0;i<count;i++) {
      const p=profile(i/count),q=profile((i+1)/count)
      j.rod(cord,p,q,.028)
      const mid=lerp(p,q,.5)
      const apex:Point=[mid[0]-.135,mid[1]-.65,mid[2]+.16]
      j.quad(fabric[i%4],lerp(p,q,.1),lerp(p,q,.9),apex,apex)
    }
  }
  for(const s of sides) {
    const a:Point=[s*27.67,0,0], b:Point=[s*27.67,2.28,0]
    j.rod(walnut,a,b,.1)
    j.ball(gold,b,.18)
  }
  j.finish('Lady Mary · gréement')
}

export function createMary(): THREE.Group {
  const j=new Joinery()
  j.group.name='Lady Mary'
  hull(j)
  decks(j)
  promenade(j)
  rig(j)
  return j.group
}
