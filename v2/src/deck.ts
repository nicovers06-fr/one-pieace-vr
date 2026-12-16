import * as T from 'three'

const { PI, sin, cos, abs, min, max } = Math
const V = (x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const Y=V(0,1,0), tau=2*PI
const oak=0xb76036, teak=0xe59652, honey=0xfcc572, grain=0x8c4128, mahogany=0x713226
const iron=0x3e4158, gold=0xffc33f, brass=0xc27331, rope=0xc99355, navy=0x194358, ivory=0xffefcd
const white=0xffffff, cable=0x876349, glass=0x4197af
type Rotation=[number,number,number]|T.Quaternion
const orient=(a:T.Vector3,b:T.Vector3)=>new T.Quaternion().setFromUnitVectors(Y,b.clone().sub(a).normalize())
const quat=(r:Rotation)=>r instanceof T.Quaternion?r:new T.Quaternion().setFromEuler(new T.Euler(...r))

// One indexed mesh per finish. Three's renderer can draw the entire deck in a
// handful of calls, including the ratlines, tiny pins and carved rail trim.
class Yard {
  vertices:number[]=[]
  normals:number[]=[]
  colors:number[]=[]
  indices:number[]=[]
  private v=new T.Vector3()
  private color=new T.Color()
  private vertex(c:number,p:T.Vector3,n:T.Vector3){
    this.vertices.push(p.x,p.y,p.z)
    this.normals.push(n.x,n.y,n.z)
    const rgb=this.color.setHex(c)
    this.colors.push(rgb.r,rgb.g,rgb.b)
  }
  add(g:T.BufferGeometry,c:number,x:number,y:number,z:number,r?:Rotation){
    const shift=this.vertices.length/3, a=g.attributes.position,b=g.attributes.normal
    const q=r?quat(r):null
    const p=new T.Vector3()
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i);this.v.fromBufferAttribute(b,i)
      if(q){p.applyQuaternion(q);this.v.applyQuaternion(q)}
      p.x+=x;p.y+=y;p.z+=z
      this.vertex(c,p,this.v)
    }
    const ids=g.index
    if(ids)for(let i=0;i<ids.count;i++)this.indices.push(shift+ids.getX(i))
    else for(let i=0;i<a.count;i++)this.indices.push(shift+i)
    g.dispose()
  }
  quad(c:number,a:T.Vector3,b:T.Vector3,d:T.Vector3,e:T.Vector3){
    const k=this.vertices.length/3
    const n=b.clone().sub(a).cross(e.clone().sub(a)).normalize()
    for(const v of [a,b,d,e])this.vertex(c,v,n)
    this.indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r?:Rotation){
    this.add(new T.BoxGeometry(w,h,d),c,x,y,z,r)
  }
  ball(c:number,x:number,y:number,z:number,w:number,h=w,d=w,r?:Rotation){
    this.add(new T.SphereGeometry(1,10,6).scale(w,h,d),c,x,y,z,r)
  }
  rod(c:number,a:T.Vector3,b:T.Vector3,r:number,end=r,seg=7){
    const p=a.clone().lerp(b,.5)
    this.add(new T.CylinderGeometry(end,r,a.distanceTo(b),seg),c,p.x,p.y,p.z,orient(a,b))
  }
  post(c:number,x:number,y:number,z:number,r:number,h:number,top=r,seg=12){
    this.add(new T.CylinderGeometry(top,r,h,seg),c,x,y,z)
  }
  ring(c:number,x:number,y:number,z:number,r:number,t:number,rot:Rotation=[PI/2,0,0],n=24){
    this.add(new T.TorusGeometry(r,t,5,n),c,x,y,z,rot)
  }
  curve(c:number,points:T.Vector3[],r:number,n=10){
    this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,5,false),c,0,0,0)
  }
  mesh(parent:T.Object3D,name:string){
    const geo=new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.computeBoundingSphere()
    const result=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    result.name=name;result.receiveShadow=true;parent.add(result)
    return result
  }
}

// Cross sections run aft to forward. The observer stands just inboard of the
// starboard rail. Clear the deck between the masts for the action.
function beam(x:number){
  return 6.27-2.1*max(0,(-x-6)/10)**2-6.21*max(0,(x-6)/12)**2
}
function floorboards(group:T.Group){
  const img=document.createElement('canvas')
  const w=img.width=4096,h=img.height=1536,c=img.getContext('2d')!
  let seed=547
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  c.fillStyle='#653a31';c.fillRect(0,0,w,h)
  for(let i=0;i<48;i++){
    const y=i*32,offset=i*197%454
    for(let x=offset-454;x<w;x+=454){
      c.fillStyle=['#db965b','#dd934f','#e3a060','#e19b52','#e7a564','#e6a05a'][Math.floor(rand()*6)]
      c.fillRect(x+1.1,y+1.45,452,30.5)
      c.fillStyle='#ffd38b';c.fillRect(x+2,y+2,450,1.05)
      c.fillStyle='#b87342';c.fillRect(x+1,y+31,452,.86)
      for(let j=0;j<14;j++){
        const xs=x+rand()*352,ys=y+3+rand()*27,dx=13+rand()*88
        c.strokeStyle=j%3?'#7b371f37':'#ffeba364';c.lineWidth=.21+rand()*.78
        c.beginPath();c.moveTo(xs,ys)
        c.bezierCurveTo(xs+dx*.27,ys+1.7,xs+dx*.62,ys-1,xs+dx,ys+.33)
        c.stroke()
      }
      if(rand()<.34){
        const xx=x+37+rand()*349, yy=y+9+rand()*13
        c.strokeStyle='#99542c97';c.lineWidth=.87
        for(let l=0;l<3;l++){
          c.beginPath();c.ellipse(xx,yy,5+7*l,1+l*1.53,0,0,tau);c.stroke()
        }
      }
      for(const pin of [x+6,x+448])for(const dy of [7,26]){
        c.fillStyle='#825039';c.beginPath();c.arc(pin,y+dy,1.42,0,tau);c.fill()
        c.fillStyle='#ffcd82';c.fillRect(pin-.92,y+dy-.83,1,.95)
      }
    }
  }
  c.save();c.scale(w/34,h/12.6);c.translate(16,6.3)
  function shadow(x:number,z:number,a:number,b:number,density=.53){
    c.save();c.translate(x,z);c.scale(a,b)
    const g=c.createRadialGradient(0,0,.17,0,0,1)
    g.addColorStop(0,'rgba(63,28,40,'+density+')');g.addColorStop(1,'rgba(63,28,40,0)')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  for(const d of [-1,1]){
    for(let x=-15.9;x<18;x+=.3)shadow(x,beam(x)*d,.53,.73,.47)
    for(const x of [-7.4,9.8])shadow(x,0,1.75,1.6,.64)
    for(const [x,z] of cargo)shadow(x,d*z,1,.88,.57)
    for(const a of [-9.7,12.5])shadow(a,3.8*d,2.1,1.1,.42)
  }
  shadow(-12,0,1.43,6.11,.6);shadow(-10.5,0,1.1,1.2,.7)
  c.restore()
  const map=new T.CanvasTexture(img);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let i=0;i<=68;i++){
    const x=-16+i/2
    for(const z of [-beam(x),beam(x)]){pos.push(x,0,z);uv.push(i/68,.5-z/12.6)}
    const k=2*i
    if(i>0)idx.push(k-2,k-1,k,k,k-1,k+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  const floor=new T.Mesh(geo,new T.MeshLambertMaterial({map,side:T.DoubleSide}))
  floor.name='Lattes de teck et chevilles';floor.receiveShadow=true;group.add(floor)
}

function rails(s:Yard,trim:Yard,panels:Yard){
  // Strakes, rubbing strips and layered cap rails follow the flare of the hull.
  for(const d of [-1,1]){
    const q=(x:number,y:number,inset=0)=>V(x,y,d*(beam(x)*(1-min(1,max(0,-y/6))**2)+inset))
    for(let i=-16;i<18;i++){
      const segment=(a:number,b:number,p:number,r:number,c:number,yard=s)=>{
        const ll=q(i,a,p),lr=q(i+1,a,p),ul=q(i,b,p),ur=q(i+1,b,p)
        const il=q(i,a,r),ir=q(i+1,a,r),it=q(i,b,r),ib=q(i+1,b,r)
        yard.quad(c,ll,lr,ur,ul);yard.quad(c,it,ib,ir,il)
        yard.quad(c,ul,ur,ib,it);yard.quad(c,ll,il,ir,lr)
      }
      for(let j=0;j<16;j++){
        const y=-j*.36
        s.quad(j>8?mahogany:j%2?oak:grain,q(i,y),q(i+1,y),q(i+1,y-.36),q(i,y-.36))
      }
      segment(-.38,.29,-.15,.053,white,panels)
      segment(-.54,-.411,-.02,.08,white,trim)
      segment(.053,.102,-.173,.102,white,trim)
      segment(.246,.328,-.198,.138,oak)
      segment(.309,.348,-.203,.149,honey)
      segment(.756,.831,-.147,.117,white,panels)
      segment(.803,.874,-.172,.142,white,trim)
      segment(.861,.955,-.208,.171,oak)
      segment(.945,.989,-.212,.177,teak)
      for(const x of [i,i+.5]){
        const z=d*(beam(x)-.037),large=x%2===0
        if(large){
          s.box(mahogany,x,.488,z,.245,.986,.302)
          trim.box(white,x,.688,z,.248,.592,.31)
          s.box(gold,x,1.008,z,.316,.063,.364)
          s.box(oak,x,1.063,z,.266,.057,.331)
          s.box(grain,x,.233,z,.291,.454,.428)
          s.box(brass,x,.438,z,.301,.073,.437)
          s.ball(gold,x,.286,z-d*.221,.043,.043,.018)
        }else{
          s.post(oak,x,.547,z,.052,.455,.052,8)
          s.post(teak,x,.461,z,.105,.224,.069,8)
          s.post(oak,x,.724,z,.067,.092,.099,8)
          s.post(gold,x,.587,z,.081,.039,.079,8)
        }
      }
    }
  }
  s.box(grain,-16,-2.61,0,.12,5.21,8.35)
  s.box(oak,17.963,-1.69,0,.31,5.33,.32)
  s.post(mahogany,15.378,.279,0,.438,.558,.373)
  s.post(brass,15.378,.494,0,.412,.101)
  s.rod(oak,V(15,.41,0),V(23.4,3.1,0),.278,.145,12)
  for(let i=0;i<9;i++){
    const a=V(15,.41,0),b=V(23.4,3.1,0)
    s.rod(i<6?rope:gold,a.clone().lerp(b,.157+.113*i),a.lerp(b,.177+.113*i),.281-.015*i)
  }
}

const cargo=[[-4.22,5.34],[-5.19,5.28],[5.71,5.12],[6.76,4.94],[13.71,2.08],[-10.51,2.01]]

function fittings(s:Yard,trim:Yard,panels:Yard){
  // Quarterdeck, transom windows and the wheel in front of the cabin doors.
  s.box(mahogany,-13.75,1.42,0,4.2,2.84,8.52)
  panels.box(white,-13.601,1.49,0,4.108,2.88,8.53)
  for(const [y,h,r,c] of [[.14,.28,4.4,grain],[.31,.062,4.46,gold],[2.65,.141,4.45,oak],[2.79,.084,4.55,gold],[2.91,.158,4.57,teak]]){
    s.box(c,-13.644,y,0,4.4,h,r*2)
  }
  for(const d of [-1,1]){
    s.box(grain,-11.428,1.166,.484*d,.224,2.327,.946)
    for(let i=0;i<5;i++)s.box(oak,-11.284,1.179,(.1+.19*i)*d,.063,2.201,.171)
    s.rod(gold,V(-11.25,1.091,d*.147),V(-11.176,1.091,d*.147),.049)
    s.ball(gold,-11.163,1.091,.147*d,.074)
    for(const z of [1.046,4.09]){
      s.box(oak,-11.47,1.294,z*d,.441,2.588,.146)
      trim.box(white,-11.255,1.49,z*d,.038,2.175,.057)
    }
    for(const z of [1.921,3.319]){
      s.box(mahogany,-11.486,1.47,z*d,.211,1.85,1.297)
      s.box(glass,-11.339,1.47,z*d,.064,1.694,1.142)
      for(let j=0;j<4;j++)s.box(ivory,-11.302,1.47,z*d-.546+.364*j,.053,1.692,.047)
      for(let j=0;j<4;j++)s.box(ivory,-11.292,.647+j*.549,z*d,.061,.044,1.132)
      s.box(brass,-11.287,.54,z*d,.253,.117,1.393)
    }
    s.box(teak,-12.031,2.911,4.936*d,.639,.158,1.767)
    s.box(mahogany,-14.056,3.469,4.332*d,3.779,.121,.133)
    for(let j=0;j<8;j++)s.post(teak,-15.733+j*.5,3.23,4.332*d,.063,.569)
    const z=5.056*d
    for(let j=0;j<13;j++){
      const x=-8.324-.299*j,y=(j+1)*.23
      s.box(grain,x,y/2-.052,z,.301,y-.1,1.408)
      s.box(teak,x,y-.054,z,.343,.108,1.49)
      s.box(brass,x+.144,y-.088,z,.06,.034,1.502)
      s.post(oak,x,y+.392,z+.627*d,.064,.827)
    }
    s.rod(oak,V(-8.126,1.016,z+.627*d),V(-11.968,3.989,z+.627*d),.083)
    s.ball(gold,-8.126,1.016,z+.627*d,.122)
  }
  s.post(oak,-10.51,.621,0,.127,1.242)
  s.post(brass,-10.51,.108,0,.319,.216,.233)
  s.rod(iron,V(-10.74,1.257,0),V(-10.13,1.257,0),.128)
  s.rod(gold,V(-10.238,1.257,0),V(-10.128,1.257,0),.18)
  s.ring(mahogany,-10.289,1.257,0,.684,.087,[0,PI/2,0],32)
  s.ring(gold,-10.204,1.257,0,.682,.019,[0,PI/2,0],32)
  for(let i=0;i<10;i++){
    const p=(r:number)=>V(-10.294,1.257+r*sin(i*tau/10),r*cos(i*tau/10))
    s.rod(teak,p(.09),p(.954),.062,.041)
    s.rod(brass,p(.753),p(.798),.073)
    const end=p(.937)
    s.ball(oak,end.x,end.y,end.z,.077)
  }
  for(const d of [-1,1]){
    for(const [x,z] of cargo){
      if(x===-5.19||x===6.76){
        s.box(grain,x,.476,z*d,.97,.952,.955)
        for(let i=0;i<6;i++)s.box(teak,x,.476,z*d+.801*(i/5-.5),.979,.978,.145)
        for(const a of [-1,1]){
          s.box(oak,x,.485,z*d+.426*a,1.021,1.004,.127)
          s.box(honey,x+.422*a,.49,z*d,.127,1.001,1.021)
          s.box(teak,x,.488+.418*a,z*d,.895,.155,1.015)
          s.box(honey,x,.49,z*d+.497*a,.945,.094,.069,[0,0,.786])
        }
      } else {
        const h=x<0?1.13:.986
        s.post(oak,x,.25*h,z*d,.381,.5*h,.442,14)
        s.post(oak,x,.75*h,z*d,.442,.5*h,.381,14)
        for(let j=0;j<14;j++){
          const a=j*tau/14,p=(y:number,r:number)=>V(x+r*sin(a),h*y,z*d+r*cos(a))
          s.rod(grain,p(.052,.393),p(.5,.444),.008)
          s.rod(grain,p(.5,.444),p(.959,.393),.008)
        }
        for(const f of [.068,.298,.702,.932]){
          const r=.454-.126*abs(f-.5)
          s.post(iron,x,h*f,z*d,r,.077,r,14)
          s.ball(brass,x,h*f,(z-r*.98)*d,.024)
        }
        s.post(teak,x,h,z*d,.367,.014,.367,14)
        s.ring(grain,x,h,z*d,.376,.023,[PI/2,0,0],14)
      }
    }
    for(const x of [-9.7,12.5]){
      const z=x>0?3.35:3.74
      for(const r of [.22,.291,.362,.431,.505,.581])s.ring(rope,x,.059,z*d,r,.042)
      s.curve(rope,[V(x,.092,z*d+.551),V(x+.52,.115,z*d+.414),V(x+.496,.124,z*d-.226),V(x+.826,.052,z*d-.64),V(x+1.23,.047,z*d-.913)],.039,18)
    }
  }
}

function rigging(s:Yard,trim:Yard,panels:Yard){
  for(const x of [-7.4,9.8]){
    const tall=x<0
    const h=tall?19.1:15.8
    s.post(oak,x,h/2,0,.416,h,.134,16)
    for(const [y,r,d,c] of [[.11,.681,.22,mahogany],[.269,.598,.102,brass],[.373,.526,.127,oak],[.518,.493,.16,iron],[.846,.446,.483,rope],[1.171,.44,.155,iron],[2.198,.421,.158,iron],[6.603,.36,.19,iron]]){
      s.post(c,x,y,0,r,d,r,16)
    }
    for(let i=0;i<6;i++)s.ring(rope,x,.646+.082*i,0,.437,.046)
    s.post(grain,x,h*.657,0,.513,.743,1.062,16)
    s.post(teak,x,h*.657+.422,0,1.118,.157,1.118,16)
    trim.post(white,x,h*.657+.535,0,1.146,.089,1.146,16)
    for(let j=0;j<12;j++){
      const a=j*tau/12
      s.post(oak,x+1.051*sin(a),h*.657+.921,1.051*cos(a),.053,.844)
    }
    s.ring(oak,x,h*.657+1.321,0,1.057,.069)
    s.ball(gold,x,h,0,.218,.323,.218)

    for(const d of [-1,1]){
      const lead=tall?1:-1
      // The forward shrouds sit clear of the airborne performer's arc.
      const start=tall?-8.97:10.71
      const leg=(k:number,t:number)=>{
        const a=start+k*.739,z=beam(a)+.266
        const top=x+(k-2)*.098+(tall?-.286:.472)
        return V(a,.637,z*d).lerp(V(top,h*.616,.287*d),t)
      }
      for(let k=0;k<6;k++){
        const a=leg(k,0),b=leg(k,.038)
        s.rod(k%2?cable:grain,b,leg(k,1),.029,.026,6)
        for(const v of [a,b]){
          s.rod(mahogany,v.clone().add(V(0,0,-.076)),v.clone().add(V(0,0,.076)),.134,.134,9)
          s.ring(rope,v.x,v.y,v.z,.135,.022,[0,0,0],10)
          for(const j of [-1,1])s.ball(brass,v.x+j*.054,v.y,v.z-.083*d,.034,.034,.016)
        }
        for(const j of [-1,0,1])s.rod(rope,a.clone().add(V(j*.072,0,0)),b.clone().add(V(j*.072,0,0)),.014)
        s.rod(iron,V(a.x,-.696,a.z-.296*d),a,.047)
      }
      for(let k=0;k<20;k++){
        const f=.084+.043*k
        s.rod(cable,leg(0,f),leg(5,f),.017,.017,5)
      }
      // A slack sheet and a separate taut line frame the broadside view.
      const ax=tall?-4.08:4.71,az=d*(beam(ax)-.107)
      s.curve(cable,[V(ax,1.01,az),V(ax-.75*lead,3.019,d*4.97),V(x+.38,tall?8.225:14.166,.25*d)],.027)
      s.rod(cable,V(ax-.16*lead,1.03,az),V(x+.05,tall?10.48:15.527,.637*d),.026)
      s.post(iron,ax,.577,az,.118,1.14)
      s.post(brass,ax,1.183,az,.167,.093)
      s.post(rope,ax,.94,az,.148,.176)
    }
    // A series of curved cloth strips gives each sail a cambered profile,
    // a tapered foot, stitched vertical seams and a contrasting edge.
    for(const upper of [false,true]){
      const height=upper?h*.868:h*.576
      const drop=upper?3.144:tall?6.131:4.401
      const width=(upper?4.03:6.862)*(tall?1:.834)
      const point=(u:number,v:number)=>{
        const belly=sin(v*PI*.883)*(.43+(1-u*u)*.821)*(upper?.71:1)
        return V(x+(tall?1:-1)*(.411+belly)+.099*width*u,height-drop*v+.847*v*(1-u*u),width*u*(1-.073*v))
      }
      s.rod(mahogany,point(-1.09,0),point(1.09,0),.143,.136,10)
      for(let i=-6;i<6;i++){
        const u=i/6,r=(i+1)/6
        for(let j=0;j<8;j++){
          const a=j/8,b=(j+1)/8
          const v=point(u,a),w=point(u,b)
          s.quad(i%2?ivory:0xfff6df,v,w,point(r,b),point(r,a))
          s.rod(0xcfb986,v,w,.012,.012,4)
        }
        trim.rod(white,point(u,1),point(r,1),.041)
      }
      for(const d of [-1,1]){
        s.rod(brass,point(1.01*d,0),point(1.069*d,0),.181)
        s.rod(cable,point(1.019*d,0),V(x,h*(upper?.98:.64),0),.027)
      }
    }
    panels.quad(white,V(x,h-.41,0),V(x-2.342,h-.222,-.317),V(x-1.621,h-1.02,-.113),V(x,h-1.6,0))
  }
  for(const [a,b] of [[V(-15,3.35,0),V(-7.4,18.64,0)],[V(-7.4,18.64,0),V(9.8,15.46,0)],[V(9.8,15.46,0),V(23.01,2.973,0)]]){
    const mid=a.clone().lerp(b,.5);mid.y-=.851
    s.curve(cable,[a,mid,b],.043,15)
  }
}

function washBucket(group:T.Group){
  const bucket=new Yard()
  const x=-1.047,z=.346
  bucket.post(oak,x,.185,z,.173,.37,.231,14)
  bucket.post(0x74cde1,x,.373,z,.209,.006,.209,14)
  bucket.ring(grain,x,.376,z,.222,.014,[PI/2,0,0],14)
  bucket.post(iron,x,.063,z,.191,.041,.199,14)
  bucket.post(iron,x,.308,z,.224,.056,.235,14)
  const handle=Array.from({length:11},(_,i)=>V(x+.234*cos(i*PI/10),.317+.216*sin(i*PI/10),z-.116*sin(i*PI/10)))
  bucket.curve(iron,handle,.009,14)
  for(const d of [-1,1])bucket.ball(gold,x+.235*d,.31,z,.024)
  for(let i=0;i<14;i++){
    const a=2.39*i,r=.068+.013*(i%9)
    bucket.ball(white,x+r*cos(a),.376,z+r*sin(a),.019+.019*(1+sin(a)))
  }
  const result=bucket.mesh(group,'Seau de lavage')
  const img=document.createElement('canvas')
  img.width=512;img.height=192
  const c=img.getContext('2d')!
  const shadow=c.createRadialGradient(71,86,20,71,86,74)
  shadow.addColorStop(0,'rgba(63,26,27,.56)');shadow.addColorStop(1,'rgba(72,24,46,0)')
  c.fillStyle=shadow;c.fillRect(0,0,165,175)
  for(const [u,v,w,h] of [[337,99,117,43],[422,124,44,21],[239,113,51,19],[152,80,23,11],[331,154,16,5],[471,68,11,7]]){
    c.beginPath();c.ellipse(u,v,w,h,0,0,tau)
    c.fillStyle='rgba(99,189,208,.26)';c.fill()
    c.beginPath();c.ellipse(u,v,w,h,0,.184,.77)
    c.lineWidth=2;c.strokeStyle='#ffffe8e3';c.stroke()
  }
  const map=new T.CanvasTexture(img);map.colorSpace=T.SRGBColorSpace
  const wet=new T.Mesh(new T.PlaneGeometry(2.184,.819),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  wet.rotation.x=-PI/2;wet.position.set(-.252,.003,.388)
  result.add(wet)
  return result
}

export function createDeck(){
  const group=new T.Group();group.name='Le pont'
  const woodwork=new Yard(), fillets=new Yard(), bulwarks=new Yard()
  floorboards(group)
  rails(woodwork,fillets,bulwarks)
  fittings(woodwork,fillets,bulwarks)
  rigging(woodwork,fillets,bulwarks)
  woodwork.mesh(group,'Coque, gréement et apparaux')
  const border=fillets.mesh(group,'Filets dorés')
  const side=bulwarks.mesh(group,'Pavois')
  const bucket=washBucket(group)
  const update=(shot:string,_progress:number,_seconds:number)=>{
    const pink=shot==='watch'
    bucket.visible=pink
    border.material.color.setHex(pink?0xffaed5:gold)
    side.material.color.setHex(pink?0xd83676:navy)
  }
  update('',0,0)
  return {group,update}
}
