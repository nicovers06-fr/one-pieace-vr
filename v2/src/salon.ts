import * as T from 'three'

// Salon de danse du paquebot, en mètres. Les décors immobiles et chaque
// costume sont regroupés par matériau pour limiter les appels de rendu.
const { PI, sin, cos, abs, atan2, max, min } = Math
const TAU=2*PI
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const white=0xfff6df, ivory=0xffe6b4, ochre=0xc3853e, gold=0xffc653, glint=0xffec93
const sea=0x18536a, wine=0x932442, silk=0xc52c46
const oak=0xa94e2b, wood=0x803625, dark=0x482337, ink=0x241d35
const up=V(0,1,0)
const clamp=(x:number)=>min(1,max(0,x))
const smooth=(x:number)=>{const a=clamp(x);return a*a*(3-2*a)}
const ramp=(t:number,a:number,b:number)=>smooth((t-a)/(b-a))
type P=[number,number,number]
type Row=[number,number,number,number?]
type Rot=T.Quaternion|P
const axis=(a:T.Vector3,b:T.Vector3)=>new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize())
const quat=(r:Rot)=>r instanceof T.Quaternion?r:new T.Quaternion().setFromEuler(new T.Euler(...r))
function canvas(w:number,h:number,fn:(c:CanvasRenderingContext2D)=>void){
  const img=document.createElement('canvas')
  img.width=w;img.height=h;fn(img.getContext('2d')!)
  const tex=new T.CanvasTexture(img);tex.colorSpace=T.SRGBColorSpace
  return tex
}

class Carving {
  private p:number[]=[];private n:number[]=[];private c:number[]=[];private idx:number[]=[]
  private v=new T.Vector3()
  add(g:T.BufferGeometry,col:number,x=0,y=0,z=0,r?:Rot){
    const shift=this.p.length/3, a=g.attributes.position,b=g.attributes.normal
    const rgb=new T.Color(col),q=r?quat(r):null
    for(let i=0;i<a.count;i++){
      const v=this.v.fromBufferAttribute(a,i);if(q)v.applyQuaternion(q)
      this.p.push(x+v.x,y+v.y,z+v.z)
      v.fromBufferAttribute(b,i);if(q)v.applyQuaternion(q)
      this.n.push(v.x,v.y,v.z)
      this.c.push(rgb.r,rgb.g,rgb.b)
    }
    const ids=g.index
    if(ids)for(let i=0;i<ids.count;i++)this.idx.push(shift+ids.getX(i))
    else for(let i=0;i<a.count;i++)this.idx.push(shift+i)
    g.dispose()
  }
  box(col:number,x:number,y:number,z:number,w:number,h:number,d:number,r?:Rot){
    this.add(new T.BoxGeometry(w,h,d),col,x,y,z,r)
  }
  oval(col:number,x:number,y:number,z:number,w:number,h=w,d=w,r?:Rot,n=10){
    this.add(new T.SphereGeometry(1,n,max(4,Math.round(n*.6))).scale(w,h,d),col,x,y,z,r)
  }
  rod(col:number,a:T.Vector3,b:T.Vector3,r:number,end=r,seg=8){
    const h=a.distanceTo(b),p=a.clone().lerp(b,.5)
    this.add(new T.CylinderGeometry(end,r,h,seg),col,p.x,p.y,p.z,axis(a,b))
  }
  post(col:number,x:number,y:number,z:number,r:number,h:number,top=r,seg=10){
    this.add(new T.CylinderGeometry(top,r,h,seg),col,x,y,z)
  }
  ring(col:number,x:number,y:number,z:number,r:number,thickness:number,rotation:Rot=[PI/2,0,0],arc=TAU,n=30){
    this.add(new T.TorusGeometry(r,thickness,5,n,arc),col,x,y,z,rotation)
  }
  curve(col:number,ps:T.Vector3[],r:number,n=14){
    this.add(new T.TubeGeometry(new T.CatmullRomCurve3(ps),n,r,5,false),col)
  }
  patch(col:number,...points:P[]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
    const indices:number[]=[]
    for(let i=1;i<points.length-1;i++)indices.push(0,i,i+1)
    g.setIndex(indices);g.computeVertexNormals();this.add(g,col)
  }
  // Loft of elliptical cross-sections. Coordinates run from hem to collar.
  form(col:number,rows:Row[],pleats=0,n=20){
    const coords:number[]=[],idx:number[]=[]
    for(let j=0;j<rows.length;j++){
      const [y,rx,rz,z=0]=rows[j]
      for(let i=0;i<n;i++){
        const a=i*TAU/n,w=1+pleats*cos(a*12)
        coords.push(rx*w*sin(a),y,rz*w*cos(a)+z)
        const k=j*n+i,l=j*n+(i+1)%n
        if(j>0)idx.push(k-n,l-n,k,k,l-n,l)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    g.setIndex(idx);g.computeVertexNormals();this.add(g,col)
  }
  mesh(parent:T.Object3D,mat:T.Material,name:string){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    geometry.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    geometry.setIndex(this.idx);geometry.computeBoundingSphere()
    const mesh=new T.Mesh(geometry,mat);mesh.name=name;mesh.receiveShadow=true;parent.add(mesh)
    return mesh
  }
}

function parquet(){
  const size=2048
  const tex=canvas(size,size,c=>{
    c.fillStyle='#653527';c.fillRect(0,0,size,size)
    let seed=321
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    c.translate(1024,1024)
    for(let ix=-8;ix<8;ix++)for(let iz=-8;iz<8;iz++){
      c.save();c.translate(ix*128+64,iz*128+64)
      if((ix+iz)%2)c.rotate(PI/2)
      for(let i=0;i<4;i++){
        const y=-64+32*i
        c.fillStyle=['#da8a52','#d88345','#e1a15e','#bf6e40','#cd814c','#df9752'][Math.floor(rand()*6)]
        c.fillRect(-63.5,y+.5,127,31)
        c.fillStyle='#ffc06b';c.fillRect(-63,y+1,126,.86)
        for(let j=0;j<10;j++){
          c.fillStyle=j%3?'#8f421f30':'#fff7a228'
          c.fillRect(-63+rand()*67,y+rand()*30,rand()*53+6,.5+rand()*1.1)
        }
      }
      c.restore()
    }
    function circle(r:number,col:string,t:number){
      c.strokeStyle=col;c.lineWidth=t;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()
    }
    for(const rad of [226,567]){
      circle(rad,'#6b3428',51);circle(rad,'#f3c885',42);circle(rad,'#195164',34)
      c.fillStyle='#ffc579'
      const n=rad>500?96:40
      for(let i=0;i<n;i++){
        c.rotate(TAU/n)
        c.beginPath();c.moveTo(rad-12,0);c.lineTo(rad,14);c.lineTo(rad+12,0);c.lineTo(rad,-14);c.fill()
      }
    }
    for(let i=0;i<16;i++){
      c.rotate(PI/8)
      const l=i%2?334:477
      c.beginPath();c.moveTo(-44,-77);c.lineTo(0,-l);c.lineTo(44,-77);c.fillStyle='#9f4b24';c.fill()
      c.beginPath();c.moveTo(-44,-77);c.lineTo(0,-l);c.lineTo(0,-77);c.fillStyle='#ffcc7c';c.fill()
    }
    circle(54,'#24394a',106);circle(92,'#ffb654',6)
    for(let i=0;i<8;i++){
      c.rotate(PI/4);c.fillStyle='#ffdb83';c.beginPath();c.moveTo(0,-82)
      c.lineTo(-14,-29);c.lineTo(0,0);c.lineTo(14,-29);c.fill()
    }
    for(const w of [12,7,3]){
      c.strokeStyle=w===7?'#ffc579':'#6d3024';c.lineWidth=w
      const d=940+w*4;c.strokeRect(-d,-d,2*d,2*d)
    }
    const g=c.createRadialGradient(0,0,120,0,0,1230)
    g.addColorStop(0,'#ffdf960f');g.addColorStop(.63,'#7a39100d');g.addColorStop(.91,'#4e191257');g.addColorStop(1,'#37131d8f')
    c.fillStyle=g;c.fillRect(-1024,-1024,2048,2048)
  })
  tex.anisotropy=4
  const floor=new T.Mesh(new T.PlaneGeometry(16,19),new T.MeshLambertMaterial({map:tex}))
  floor.rotation.x=-PI/2;floor.receiveShadow=true;floor.name='Parquet marqueté'
  return floor
}

function architecture(group:T.Group,mat:T.Material,light:T.Material){
  const s=new Carving(), lamps=new Carving()
  group.add(parquet())
  s.box(wood,0,-.116,0,16.3,.22,19.3)
  s.box(0x235265,0,8.94,0,16.32,.22,19.32)
  function baluster(x:number,y:number,z:number){
    s.post(gold,x,y+.51,z,.026,.92,.026,6)
    s.post(wood,x,y+.51,z,.091,.338,.044,8)
    s.post(ochre,x,y+.31,z,.066,.09);s.post(gold,x,y+.7,z,.067,.053)
  }
  function column(x:number,z:number){
    s.post(white,x,4.52,z,.233,7.89,.216,12)
    for(let i=0;i<8;i++){
      const a=i*PI/4;s.post(ochre,x+.222*sin(a),4.52,z+.222*cos(a),.017,7.7,.017,5)
    }
    s.box(wood,x,.475,z,.62,.95,.62)
    for(const h of [.11,.86,1.05,3.83,6.99,7.99,8.28]){
      s.post(h>.88?gold:ochre,x,h,z,.359,.119,.359,12)
      s.post(h>.88?sea:dark,x,h+.126,z,.31,.112,.31,12)
    }
    s.post(ochre,x,8.54,z,.32,.49,.59,12)
  }
  // Sweeping twin flights, narrow brass rods across each stair runner.
  for(const sign of [-1,1]){
    const path=(t:number)=>V(sign*(2.14+2.95*cos(PI*t/2)),3.16*t,-7.41+4.3*(1-sin(t*PI/2)))
    const count=21
    for(let i=0;i<count;i++){
      const a=path(i/count),b=path((i+1)/count)
      // Quadrilaterals retain the full width through the bend.
      const offsets=(t:number)=>{
        const tangent=path(min(1,t+.001)).sub(path(max(0,t-.001)))
        return V(-tangent.z,0,tangent.x).normalize()
      }
      const A=offsets(i/count),B=offsets((i+1)/count)
      const pt=(p:T.Vector3,n:T.Vector3,k:number,h:number):P=>[p.x+n.x*k,h,p.z+n.z*k]
      const quad=(w:number,y:number,col:number)=>s.patch(col,pt(a,A,-w,y),pt(b,B,-w,y),pt(b,B,w,y),pt(a,A,w,y))
      quad(1.07,b.y,oak);quad(.798,b.y+.004,wine);quad(.733,b.y+.009,gold);quad(.705,b.y+.013,silk)
      for(const [w,col] of [[1.07,wood],[.79,wine],[.71,silk]]){
        const inset=(1.07-w)*.03,delta=a.clone().sub(b).setY(0).normalize().multiplyScalar(inset)
        const p=a.clone().add(delta)
        s.patch(col,pt(p,A,w,b.y),pt(p,A,-w,b.y),pt(p,A,-w,a.y-.01),pt(p,A,w,a.y-.01))
      }
      s.rod(gold,V(...pt(a,A,-.808,b.y)),V(...pt(a,A,.808,b.y)),.017)
      for(const k of [-1,1]){
        s.patch(wood,pt(a,A,k*1.07,0),pt(a,A,k*1.07,b.y),pt(b,B,k*1.07,b.y),pt(b,B,k*1.07,0))
        const p=V(...pt(a,A,k,a.y)),q=V(...pt(b,B,k,b.y))
        s.rod(ochre,p.clone().add(V(0,.172,0)),q.clone().add(V(0,.172,0)),.066)
        const hand=p.clone().add(V(0,1.09,0)),end=q.clone().add(V(0,1.09,0))
        s.rod(wood,hand,end,.075);s.rod(gold,hand.add(V(0,.056,0)),end.add(V(0,.056,0)),.035)
        if(i===0){
          s.post(wood,p.x,.625,p.z,.155,1.25)
          for(const y of [.07,.24,.99,1.22])s.post(gold,p.x,y,p.z,.174,.071)
          lamps.oval(0xffdf83,p.x,1.48,p.z,.175,.256,.175)
        }else baluster(p.x,p.y+.107,p.z)
      }
    }
  }
  s.box(wood,0,2.994,-8.32,15.95,.32,2.35)
  s.box(wine,0,3.16,-8.32,15.95,.027,2.35)
  s.box(ochre,0,3.036,-7.145,15.95,.144,.105)
  // Recessed main entrance beneath the upper gallery.
  s.box(sea,0,1.453,-7.198,7.26,2.905,.11)
  for(const d of [-1,1]){
    s.box(wood,d*.652,1.356,-7.096,1.28,2.712,.145)
    for(const y of [.49,1.786]){
      const h=y<1?.73:1.55
      s.box(gold,d*.652,y,-7.013,1.07,h,.036)
      s.box(oak,d*.652,y,-6.985,.986,h-.081,.03)
      s.box(dark,d*.652,y,-6.959,.865,h-.226,.034)
      s.box(wood,d*.652,y,-6.936,.805,h-.296,.027)
    }
    s.ring(gold,d*.652,1.784,-6.88,.283,.039,[0,0,0])
    s.oval(0x3f8f94,d*.652,1.784,-6.913,.263,.263,.045)
    s.oval(gold,d*.17,1.171,-6.859,.073)
    column(d*1.72,-6.83)
    for(let i=0;i<6;i++)baluster(d*(.14+i*.258),3.16,-7.168)
  }
  s.box(wood,0,4.14,-7.16,3.24,.102,.127);s.box(gold,0,4.21,-7.16,3.28,.043,.138)
  // Port and starboard galleries.
  for(const d of [-1,1]){
    for(let i=0;i<5;i++){
      const z=4.48-i*2.85
      s.box(wood,d*7.37,3.405,z,1.26,.215,2.87)
      s.box(gold,d*6.704,3.42,z,.078,.082,2.86)
      s.box(wood,d*6.72,4.445,z,.129,.11,2.89)
      for(let j=0;j<8;j++)baluster(d*6.72,3.482,z-1.265+j*.361)
    }
    for(let i=0;i<6;i++)column(d*6.714,5.91-i*2.85)
  }
  // Arcades, draperies et rosaces. Chaque baie s’ouvre sur le vrai ciel.
  function window(x:number,z:number,y:number,r:number,side=false){
    const tr=(u:number,h:number,b=0):T.Vector3=>side?V(x-Math.sign(x)*b,h,z+u):V(x+u,h,z-Math.sign(z)*b)
    const panel=(col:number,u:number,h:number,b:number,w:number,height:number,depth:number)=>{
      const p=tr(u,h,b);s.box(col,p.x,p.y,p.z,side?depth:w,height,side?w:depth)
    }
    const spring=side?5.84:5.687
    panel(wood,0,y*.5,0,r*2+.28,y,.198)
    panel(gold,0,y-.036,.046,r*2+.34,.103,.274)
    panel(sea,0,y*.5,.109,r*2-.086,y-.234,.026)
    for(const k of [-1,1]){
      panel(wood,k*(r+.069),4.4,0,.159,8.8,.235)
      panel(gold,k*(r+.032),4.4,.136,.047,8.8,.043)
      panel(ivory,k*r,(y+spring)*.5,.128,.088,spring-y,.127)
    }
    panel(wood,0,spring,.009,.083,2*(spring-y),.131)
    panel(ochre,0,spring,.107,2*r,.086,.093)
    panel(sea,0,(8.836+spring+r)/2,0,r*2,8.84-spring-r,.16)
    const arc=(a:number,R:number,b:number)=>tr(R*cos(a),spring+R*sin(a),b)
    for(let i=0;i<16;i++){
      const a=i*PI/16,b=(i+1)*PI/16
      const p=arc(a,r,0),q=arc(b,r,0)
      s.patch(sea,p.toArray(),q.toArray(),tr(r*cos(b),spring+r+.016).toArray(),tr(r*cos(a),spring+r+.016).toArray())
      s.rod(gold,arc(a,r,.158),arc(b,r,.158),.065)
      if(i%4===0)s.rod(ochre,tr(0,spring,.056),arc(a,r,.056),.033)
    }
    for(const k of [-1,1]){
      const arm=[tr(k*(r-.052),spring+r+.123,.218),tr(k*(r-.12),spring-.38,.286),tr(k*(r-.077),spring-1.6,.24),tr(k*(r-.235),y+.067,.301)]
      s.curve(wine,arm,.145)
      s.curve(silk,arm.map(a=>a.clone().add(tr(-k*.1,0,.086).sub(tr(0,0)))),.095)
    }
    s.curve(wine,[-1,-.54,0,.54,1].map(u=>tr(r*u,spring+r+.55+u*u*.63,.21)),.248)
    s.curve(gold,[-1,-.54,0,.54,1].map(u=>tr(r*u,spring+r+.31+u*u*.63,.35)),.035)
  }
  for(const d of [-1,1]){
    for(let i=0;i<6;i++)window(d*8,-7.91+i*3.165,.886,1.51,true)
    for(let i=-1;i<=1;i++)window(i*5.338,d*9.5,d<0?3.7:1.027,2.597)
    for(const h of [8.194,8.56]){
      s.box(ochre,0,h,d*9.225,16,.144,.43)
      s.box(gold,d*7.704,h,0,.24,.1,18.55)
    }
  }
  for(const R of [2.4,3.55,5.55,6.42])s.ring(ochre,0,8.762,-.1,R,.049,[PI/2,0,0],TAU,50)
  function chandelier(s:Carving,lamps:Carving,x:number,h:number,z:number,scale:number,n:number){
    const p=(a:number,r:number,dy:number)=>V(x+r*scale*sin(a),h+scale*dy,z+r*scale*cos(a))
    s.rod(ochre,p(0,0,0),V(x,8.87,z),.039*scale)
    s.ring(ochre,x,h,z,.91*scale,.047*scale)
    s.ring(gold,x,h+.065*scale,z,.918*scale,.027*scale)
    s.ring(ochre,x,h+.656*scale,z,.452*scale,.04*scale)
    for(let i=0;i<n;i++){
      const a=i*TAU/n
      const q=p(a,1.168,.238),tip=p(a,.898,-.275)
      s.curve(gold,[p(a,0,.862),p(a,.531,.43),p(a,.9,-.09),q],.032*scale,9)
      s.post(ochre,q.x,q.y,q.z,.058*scale,.142*scale,.134*scale)
      lamps.oval(0xffefa4,q.x,q.y+.201*scale,q.z,.09*scale,.178*scale,.09*scale)
      s.rod(gold,p(a,.90,0),tip,.014*scale)
      lamps.oval(0xffefcd,tip.x,tip.y,tip.z,.052*scale,.107*scale,.052*scale,undefined,6)
    }
    lamps.oval(0xffdd8a,x,h-.049,z,.51*scale,.392*scale,.51*scale)
    s.ring(gold,x,h+.05,z,.522*scale,.042*scale)
    s.oval(ochre,x,h-.393*scale,z,.193*scale,.106*scale,.193*scale)
    lamps.oval(0xfff3bd,x,h-.527*scale,z,.083*scale,.19*scale,.083*scale)
  }
  const suspension=new T.Group(),bronze=new Carving(),crystal=new Carving()
  suspension.position.set(0,8.87,-2.62)
  group.add(suspension)
  chandelier(bronze,crystal,0,4.27,-2.62,1.16,12)
  bronze.mesh(suspension,mat,'Grand lustre').position.copy(suspension.position).negate()
  crystal.mesh(suspension,light,'Pendeloques').position.copy(suspension.position).negate()
  for(const d of [-1,1])chandelier(s,lamps,d*4.77,4.68,3.5,.747,9)
  s.mesh(group,mat,'Grand escalier et galeries')
  lamps.mesh(group,light,'Lustres de cristal')
  return suspension
}

export function createSalon(){
  const group=new T.Group();group.name='Le grand salon'
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const suspension=architecture(group,mat,light)
  const animate=dance(group,mat)
  function update(progress:number,seconds:number){
    const elapsed=12*max(0,progress-.625)
    suspension.rotation.z=.005*sin(seconds*1.41)+.139*Math.exp(-.32*elapsed)*sin(elapsed*1.5)
    animate(progress,seconds)
  }
  return {group,update}
}

type Palette={coat:number,dress:number,sash:number,hair:number,bun:number,skin:number,mate:number}
const fabrics:Palette[]=[
  {coat:0x263552,dress:0x169b93,sash:0xb5f2d4,hair:0x44202a,bun:0x6a2c28,skin:0xf9bd93,mate:0xffd0ac},
  {coat:0x632946,dress:0xf57066,sash:0xffd696,hair:0x492329,bun:0x312138,skin:0xb96c47,mate:0xc07b58},
  {coat:0x203e49,dress:0x8e66c4,sash:0xf5c4d2,hair:0x9a462c,bun:0xf8bd58,skin:0xe9a475,mate:0xffd1ab},
  {coat:0x2d2e45,dress:0x4c79be,sash:0xf6da85,hair:0x281a2c,bun:0xc14731,skin:0xfbd1ad,mate:0xf6b786},
  {coat:0x343867,dress:0xf3ad34,sash:0xffecb2,hair:0xcba65d,bun:0x312133,skin:0xffcca2,mate:0xdc915e},
]

function head(female:boolean,i:number,p:Palette,parent:T.Group,material:T.Material){
  const k=new Carving(),skin=female?p.mate:p.skin,hair=female?p.bun:p.hair
  k.form(skin,[[-.124,.016,.03,.046],[-.103,.064,.065,.037],[-.047,.098,.091,.018],[.026,.111,.109,.002],[.078,.097,.083],[.118,.052,.045],[.132,0,0]],0,18)
  k.oval(hair,0,.053,-.037,.122,.126,.112,undefined,14)
  k.oval(hair,0,.116,.038,.113,.048,.083,[.02,-.05,-.225])
  for(const d of [-1,1]){
    k.oval(skin,d*.105,-.027,-.004,.022,.038,.024,undefined,8)
    k.oval(hair,d*.097,.047,.03,.022,.068,.043,[0,0,d*.05],8)
    // Enamel eyes with dark top lid, iris and specular point.
    const ey=female?.016:.012,x=.042*d
    k.oval(0x3f2230,x,.006,.102,.024,ey*1.35,.007,[0,d*.34,0],8)
    k.oval(white,x,.003,.106,.022,ey,.006,[0,d*.34,0],8)
    k.oval(hair,x,.003,.11,.011,ey,.006,undefined,8)
    k.oval(ink,x,.004,.114,.007,ey*.87,.004,undefined,7)
    k.oval(white,x-.003,.009,.118,.004,.004,.002,undefined,6)
    k.oval(hair,x,.035,.103,.025,.004,.005,[0,d*.31,d*.12],7)
    if(female){
      k.oval(0xf39274,.069*d,-.032,.089,.015,.006,.005,[0,d*.53,0],7)
      k.oval(gold,.114*d,-.061,.012,.008,.01,.008,undefined,6)
      k.oval(white,.116*d,-.081,.011,.011,.019,.012,undefined,6)
      k.oval(hair,.11*d,.026,-.058,.031,.117,.059,[-.14,0,.036*d])
    }
  }
  k.oval(skin,0,-.035,.112,.011,.019,female?.012:.02,undefined,7)
  k.curve(female?0xb6393a:0x854233,[V(-.022,-.067,.106),V(0,-.073,.107),V(.022,-.067,.106)],female?.004:.003,5)
  if(female){
    k.oval(hair,-.042,.103,.078,.073,.043,.055,[0,-.18,.426])
    k.oval(hair,.057,.091,.084,.063,.029,.045,[0,.02,-.592])
    k.oval(hair,0,.137,-.123,.091,.088,.084)
    k.ring(gold,0,.115,-.088,.083,.012,[.65,0,0],TAU,14)
    for(let j=0;j<7;j++){
      const a=j*TAU/7;k.oval(j%2?p.dress:p.sash,.098,.094+.033*sin(a),-.061+.034*cos(a),.024,.027,.027,undefined,6)
    }
    k.oval(gold,.125,.095,-.057,.019)
  }else{
    k.oval(hair,-.054,.107,.079,.077,.039,.056,[.12,0,.29])
    k.oval(hair,.057,.097,.068,.067,.039,.051,[0,.064,-.6])
    if(i===1||i===3)for(const d of [-1,1])k.oval(hair,.026*d,-.054,.109,.033,.011,.017,[0,d*.18,-d*.219],7)
  }
  return k.mesh(parent,material,'Visage')
}

function wardrobe(female:boolean,p:Palette,parent:T.Group,material:T.Material){
  const m=new Carving(),skin=female?p.mate:p.skin
  if(female){
    m.form(p.dress,[[.048,.48,.452,-.094],[.162,.45,.426,-.087],[.424,.347,.35,-.056],[.691,.235,.227,-.03],[.893,.161,.147],[1.002,.132,.115]],.042,36)
    for(const [h,r,d,z] of [[.056,.487,.455,-.095],[.119,.476,.445,-.089],[.241,.431,.41,-.078]]){
      m.form(h<.1?gold:p.sash,[[h,r,d,z],[h+.029,r-.006,d-.003,z]],.042,36)
    }
    m.form(p.dress,[[.903,.165,.135],[1.019,.13,.106],[1.175,.161,.126,.008],[1.24,.173,.129,.006],[1.275,.171,.112],[1.306,.076,.054]])
    m.form(skin,[[1.247,.167,.112],[1.299,.174,.098],[1.353,.069,.061],[1.411,.05,.052]])
    m.form(p.sash,[[.943,.156,.132],[1.035,.141,.116]])
    m.form(gold,[[1.015,.15,.123],[1.031,.15,.121]])
    m.oval(gold,0,.978,.127,.046,.039,.018)
    for(const d of [-1,1]){
      m.oval(p.sash,d*.106,.97,-.149,.119,.052,.057,[0,d*.2,d*.4])
      m.oval(p.dress,.175*d,1.278,0,.082,.077,.092)
      m.oval(p.sash,.185*d,1.275,0,.085,.044,.094,[0,.03,.16*d])
      m.oval(p.sash,.077*d,1.243,.092,.098,.041,.046,[0,.42*d,.288*d])
    }
    m.curve(gold,[V(-.097,1.341,.021),V(0,1.269,.123),V(.097,1.341,.021)],.006,9)
    m.oval(glint,0,1.264,.129,.013,.024,.016)
    m.oval(gold,0,1.008,-.153,.045)
  }else{
    m.form(p.coat,[[.791,.168,.126],[.918,.167,.123],[1.031,.143,.112],[1.323,.207,.142],[1.394,.209,.118],[1.431,.085,.076]])
    m.box(p.coat,0,.787,-.105,.288,.468,.044,[-.122,0,0])
    m.patch(white,[-.113,1.404,.111],[.113,1.404,.111],[0,1.111,.16])
    for(const d of [-1,1]){
      m.oval(p.coat,d*.191,1.345,.002,.078,.071,.085)
      m.patch(0x466389,[d*.141,1.417,.108],[d*.091,1.394,.136],[0,1.096,.154],[d*.16,1.31,.117],[d*.112,1.326,.149])
      m.oval(wine,d*.035,1.374,.151,.041,.033,.021,[0,d*.04,d*.21])
      m.patch(p.coat,[d*.16,.947,.071],[d*.105,.737,.055],[0,.908,.109])
    }
    m.oval(gold,0,1.377,.168,.023)
    m.oval(p.dress,.146,1.289,.119,.028,.03,.023)
    for(let i=0;i<3;i++)m.oval(gold,.021,1.013+.069*i,.126+.004*i,.011,.011,.011,undefined,6)
    m.post(skin,0,1.438,0,.065,.139,.058)
    m.post(white,0,1.428,0,.088,.067,.075)
  }
  return m.mesh(parent,material,female?'Robe plissée':'Habit de soirée')
}


function dance(group:T.Group,mat:T.Material){
  const limbs=new T.InstancedMesh(new T.CylinderGeometry(.89,1,1,9),new T.MeshLambertMaterial(),160)
  const joints=new T.InstancedMesh(new T.SphereGeometry(1,8,6),limbs.material,180)
  for(const node of [limbs,joints]){
    node.frustumCulled=false;node.instanceMatrix.setUsage(T.DynamicDrawUsage);node.name='Pas et gestes du bal'
    group.add(node)
  }
  let bones=0,balls=0
  const mx=new T.Matrix4(),shade=new T.Color(),sc=new T.Vector3(),zero=new T.Quaternion()
  function segment(a:T.Vector3,b:T.Vector3,r:number,col:number){
    mx.compose(a.clone().lerp(b,.5),axis(a,b),sc.set(r,a.distanceTo(b),r))
    limbs.setMatrixAt(bones,mx);limbs.setColorAt(bones++,shade.set(col))
  }
  function joint(a:T.Vector3,r:number,col:number,h=r,d=r,rotation=zero){
    mx.compose(a,rotation,sc.set(r,h,d))
    joints.setMatrixAt(balls,mx);joints.setColorAt(balls++,shade.set(col))
  }
  const ao=canvas(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'rgba(49,16,27,.56)');g.addColorStop(.51,'rgba(53,16,6,.26)');g.addColorStop(1,'rgba(56,15,7,0)')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const sm=new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false})
  const positions=[
    [.16,.73,-1.03],[-3.14,-1.207,1.04],[3.14,-1.69,2.44],[-1.08,-4.26,.24],[3.77,2.37,2.874]
  ]
  const choreographies=positions.map(([baseX,baseZ,phase],i)=>{
    const p=fabrics[i]
    const pair=new T.Group();pair.name='Valse · '+(i+1)
    group.add(pair)
    const dancers=[false,true].map(f=>{
      const body=wardrobe(f,p,pair,mat),face=head(f,i,p,pair,mat)
      const shadow=new T.Mesh(new T.PlaneGeometry(f?1.52:1.04,f?1.42:.977),sm)
      shadow.rotation.x=-PI/2;pair.add(shadow)
      return {body,face,shadow}
    })
    return (progress:number,seconds:number)=>{
      const cue=.64+.011*i
      const start=ramp(progress,cue,cue+.079),after=ramp(progress,cue+.1,cue+.22)
      const startled=sin(PI*ramp(progress,cue,cue+.135))
      // Ease into a held pose to avoid sliding feet when the music stops.
      const decel=clamp((progress-cue)/.09)
      const t=seconds*(1-start)+(cue*12+.54*(2*decel-decel*decel))*start
      const cycle=t*TAU*1.38+phase,turn=phase+t*(i%2?.791:-.778)+.076*sin(cycle/3)
      const pulse=.018*sin(cycle-.31)
      pair.position.set(baseX+.24*sin(.883*t+phase),0,baseZ+.238*cos(.748*t+phase))
      pair.rotation.y=turn
      pair.updateMatrix()
      const pose=(x:number,y:number,z:number)=>V(x,y,z).applyMatrix4(pair.matrix)
      const reach=.615-.14*start
      const join=pose(reach,1.293+pulse+.086*sin(cycle*.333)+.091*start-.23*after,0)
      for(let j=0;j<2;j++){
        const f=j===1,sg=f?-1:1,skin=f?p.mate:p.skin
        const distance=.335+.264*start+.021*sin(cycle*.5)
        const localX=sg*.056, localZ=-sg*distance
        const lift=.021+sg*.003+pulse+.056*startled
        const {body,face,shadow}=dancers[j]
        body.position.set(localX,lift,localZ);body.rotation.set(-.017-.044*startled,f?PI:0,.031*sin(cycle/3)*sg,'YXZ')
        body.updateMatrix()
        const pt=(x:number,y:number,z:number)=>V(x,y,z).applyMatrix4(body.matrix).applyMatrix4(pair.matrix)
        face.position.copy(V(0,f?1.474:1.559,.008).applyMatrix4(body.matrix))
        const look=atan2(4.5-pt(0,1.1,0).x,3.8-pt(0,1.1,0).z)-turn-(f?PI:0)
        const gaze=atan2(sin(look),cos(look))
        face.rotation.set((f?-.133:.083)+.042*sin(2.89*t)-.19*startled,(f?PI:0)+sg*.128+.15*sin(t*1.42)+start*max(-1.06,min(1.06,gaze))+.211*after*sin(seconds*3.47),-.048*sg+.09*startled,'YXZ')
        shadow.position.set(localX,.009,localZ)
        for(const d of [-1,1]){
          const side=sg*d
          if(!f){
            const step=cycle*.5+(d<0?PI:0),swing=max(0,sin(step))*(1-start)
            const ankle=pt(d*.121+.045*cos(step),.089-lift+swing*.081,.089*cos(step)*d+.094*sin(step)*abs(sin(step)))
            const hip=pt(d*.094,.881,0)
            const knee=hip.clone().lerp(ankle,.534).add(pt(.011*d,0,.053+swing*.09).sub(pt(0,0,0)))
            segment(hip,knee,.091,p.coat);segment(knee,ankle,.076,p.coat)
            joint(knee,.079,p.coat)
            const shoe=ankle.clone().add(pt(0,-.031,.057).sub(pt(0,0,0)))
            joint(shoe,.078,ink,.058,.151,pair.quaternion)
          }
          // The two hands on the open side share one moving contact point.
          const shoulder=pt(d*.191,f?1.281:1.352,0)
          const wrist=side>0?join.clone().add(V(0,f?.006:-.006,0)):
             pose(f?-.163:-.209,f?1.364+pulse:1.056+pulse,sg*(distance-.042))
          if(side<0)wrist.lerp(pt(d*.39,f?1.082:1.044,.264),start)
          else wrist.lerp(pt(d*.35,f?1.162:1.21,.39),after)
          const elbow=shoulder.clone().lerp(wrist,.49).add(pt(d*(side>0?.098:.17),-.078-.12*after,.003).sub(pt(0,0,0)))
          const col=f?skin:p.coat
          segment(shoulder,elbow,f?.046:.069,col)
          joint(elbow,f?.047:.065,col)
          const cuff=elbow.clone().lerp(wrist,.851)
          segment(elbow,cuff,f?.043:.064,f?ivory:col)
          segment(cuff,wrist,f?.035:.051,white)
          joint(wrist,.038,f?white:skin,.056,.046)
        }
      }
    }
  })
  function update(progress:number,seconds:number){
    bones=balls=0
    for(const fn of choreographies)fn(progress,seconds)
    limbs.count=bones;joints.count=balls
    for(const node of [limbs,joints]){
      node.instanceMatrix.needsUpdate=true
      if(node.instanceColor)node.instanceColor.needsUpdate=true
    }
  }
  update(0,0)
  return update
}
