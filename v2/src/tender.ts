import * as T from 'three'

const { PI, sin, cos, abs, pow } = Math
const v = (x=0, y=0, z=0) => new T.Vector3(x,y,z)
const oak = 0x8c462c, cedar = 0xb86432, pine = 0xd68843, honey = 0xf1ae5a
const pitch = 0x4b2b27, mahogany = 0x733125, brass = 0xe9a237, gold = 0xffd678
const cord = 0xe4b471, teal = 0x117783, cream = 0xffefbc
const iron = 0x493f3c, vermilion = 0xc13e28

// The complete woodwork uses three draw calls: hull and two moving oars.
class Timber {
  private readonly xyz: number[] = []
  private readonly rgb: number[] = []
  private readonly tone = new T.Color()
  private point(p:T.Vector3) {
    this.xyz.push(p.x,p.y,p.z)
    this.rgb.push(this.tone.r,this.tone.g,this.tone.b)
  }
  quad(color:number,a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3) {
    this.tone.set(color)
    this.point(a); this.point(b); this.point(c)
    this.point(a); this.point(c); this.point(d)
  }
  shape(color:number, geom:T.BufferGeometry, center=v(), q?:T.Quaternion) {
    const pos = geom.attributes.position, index = geom.index, p = v()
    this.tone.set(color)
    for (let i=0; i<(index?.count ?? pos.count); i++) {
      p.fromBufferAttribute(pos,index ? index.getX(i) : i)
      if (q) p.applyQuaternion(q)
      this.point(p.add(center))
    }
    geom.dispose()
  }
  plank(c:number, x:number,y:number,z:number, w:number,h:number,l:number) {
    this.shape(c,new T.BoxGeometry(w,h,l),v(x,y,z))
  }
  rod(c:number, start:T.Vector3,end:T.Vector3,r:number,r2=r,sides=8) {
    const d=end.clone().sub(start), h=d.length()
    if(h<1e-5)return
    this.shape(c,new T.CylinderGeometry(r2,r,h,sides),start.clone().lerp(end,.5),
      new T.Quaternion().setFromUnitVectors(v(0,1,0),d.normalize()))
  }
  bead(c:number, pos:T.Vector3, r:number) {
    this.shape(c,new T.IcosahedronGeometry(r,0),pos)
  }
  ring(c:number, pos:T.Vector3, r:number,t:number,axis:T.Vector3) {
    this.shape(c,new T.TorusGeometry(r,t,5,16),pos,new T.Quaternion().setFromUnitVectors(v(0,0,1),axis))
  }
  mesh(name:string, material:T.Material) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    geo.computeVertexNormals()
    const result=new T.Mesh(geo,material)
    result.name=name
    result.castShadow=result.receiveShadow=true
    return result
  }
}

// t runs from the stern (-1) to the bow (+1). h runs from keel to sheer.
// The two ends rise out of the water faster than the keel amidships.
function rise(t:number) { return (.207+.051*t)*t**4 }
function halfBeam(t:number,h:number) {
  const plan=pow(Math.max(0,1-pow(abs(t),t>0?2.16:2.79)),.69)
  return plan*(.265+.86*(1-(1-h)**2.32))
}
function frame(side:number,t:number,h:number,offset=0,dy=0) {
  const x = side*(halfBeam(t,h)+offset*(1-t**18))
  const y = -.61+1.109*h+rise(t)+dy
  return v(x,y,(1.93+.26*h)*t)
}

function hull(b:Timber) {
  const count=38
  const strakes=[0x672b26,0x823129,0x963c28,0x97502b,0xb05d33,0xc97239,0xb15b30,teal]
  for(const s of [-1,1]) {
    const at=(t:number,h:number,d=0,y=0)=>frame(s,t,h,d,y)
    for(let i=0;i<count;i++) {
      const t=-1+i*2/count, u=-1+(i+1)*2/count
      // Runs of overlapping planks with a dark bevel under each lap.
      const strip=(c:number,l:number,o:number,y:number,h:number,p:number,z:number)=>{
        b.quad(c,at(t,l,o,y),at(u,l,o,y),at(u,h,p,z),at(t,h,p,z))
      }
      for(let j=0;j<strakes.length;j++){
        const a=j/8, e=a+.125
        strip(strakes[j],a,.018,.006,e,0,-.004)
        strip(pitch,e,0,-.004,e,.018,.006)
        strip(j%2 ? cedar : pine,a,-.064,.003,e,-.064,-.004)
        strip(mahogany,e,-.064,-.004,e,-.064,.003)
        if(j>=4 && i%4===1) {
          b.bead(j===7 ? gold : pitch,at(t,a+.042,.014),.012)
          b.bead(brass,at(t,a+.042,.021),.008)
        }
      }
      strip(cream,.862,.008,0,.891,.021,0)
      strip(gold,.972,.012,0,.988,.012,0)
      // Rounded varnished cap rail and its inner and outer lips.
      strip(pitch,1,.022,-.021,1,.043,-.004)
      strip(oak,1,.043,-.004,1,.043,.039)
      strip(honey,1,.043,.039,1,.032,.05)
      strip(pine,1,.032,.05,1,-.093,.05)
      strip(cedar,1,-.093,.05,1,-.101,.039)
      strip(oak,1,-.101,.039,1,-.101,-.008)
      strip(pitch,1,-.101,-.008,1,-.056,-.016)
      b.quad(pitch,at(t,0),at(u,0),at(u,0).setX(0),at(t,0).setX(0))
      if(i%3===1)b.bead(brass,at(t,1,-.025,.049),.013)
    }

    // Curved ash ribs extend down into the bilge, one at each fastening station.
    for(let i=1;i<count-1;i+=3) {
      const t=-1+i*2/count
      if(abs(t)>.89)continue
      for(let k=3;k<8;k++) {
        const a=k/8,e=(k+1)/8
        const rect=(h:number,d:number,t0:number)=>at(t+t0,h,d)
        for(const f of [-1,1]){
          const q=.013*f
          b.quad(oak,rect(a,-.045,q),rect(a,-.103,q),rect(e,-.103,q),rect(e,-.045,q))
        }
        b.quad(honey,rect(a,-.103,-.013),rect(e,-.103,-.013),rect(e,-.103,.013),rect(a,-.103,.013))
      }
      b.bead(iron,at(t,.951,-.104),.016)
    }
  }

  for(const s of [-1,1]) {
    const end=frame(1,s,1), tip=end.clone().add(v(0,.135,.037*s))
    b.rod(mahogany,frame(1,s,0),tip,.048,.077)
    b.rod(brass,end,tip,.081,.072)
    b.rod(pitch,tip,tip.clone().add(v(0,.015,0)),.083)
    b.rod(gold,tip.clone().add(v(0,.015,0)),tip.clone().add(v(0,.034,0)),.074,.042)
    b.ring(brass,end.clone().add(v(0,-.134,.05*s)),.067,.014,v(1,0,0))
  }
  // Low sole, with narrow seams, changing width to fit the waterplane.
  for(let i=0;i<24;i++) {
    const t=-.94+1.88*i/24,u=t+1.88/24
    const here=(t:number,x:number,h:number)=>v(x*(halfBeam(t,(.61-rise(t))/1.109)-.035),h,2.067*t)
    b.quad(pitch,here(t,-1,-.012),here(t,1,-.012),here(u,1,-.012),here(u,-1,-.012))
    for(let j=0;j<11;j++){
      const a=j*2/11-1,e=a+2/11-.008
      b.quad([cedar,0xc4793e,0xb96734][j%3],here(t,a,0),here(t,e,0),here(u,e,0),here(u,a,0))
    }
  }
}

function thwarts(b:Timber) {
  // Seat tops are at 41 cm. The two central boards span the full width.
  for(const [z,w,y,depth] of [[0,2.07,.41,.38],[-1.28,1.63,.454,.317],[1.34,1.47,.469,.32]]){
    b.plank(oak,0,y-.103,z,w-.051,.091,.171)
    b.plank(mahogany,0,y-.045,z,w,.049,depth-.009)
    for(const s of [-1,1]){
      b.plank(s>0?0xe2944b:0xda8740,0,y-.021,z+s*depth*.25,w,.042,depth*.5-.006)
      b.plank(honey,0,y-.008,z+s*depth*.494,w,.011,.007)
      const x=s*(w/2-.157)
      b.plank(cedar,x,y*.43,z,.066,y*.86,depth*.73)
      b.rod(oak,v(x,0,z),v(x*.68,y-.088,z),.029)
      for(const q of [-1,1]){
        b.rod(mahogany,v(x,y,z+q*.087),v(x,y+.003,z+q*.087),.018)
        b.bead(brass,v(x,y,z+q*.087),.013)
      }
    }
    for(let j=0;j<10;j++) {
      const zz=z+depth*(.09+.085*j-.5)
      const x=w*.31*sin(j*4.771+z)
      const len=w*(.11+.073*cos(j*2.7))
      b.quad(j%3?honey:cedar,v(x-len,y+.001,zz),v(x,y+.001,zz-.004),
        v(x+len,y+.001,zz+.002),v(x,y+.001,zz+.003))
    }
  }

  // Brass cleat with a coiled length of line stored on the forward thwart.
  const center=v(.31,.47,1.33)
  b.plank(mahogany,.31,.477,1.33,.233,.021,.065)
  for(const s of [-1,1]){
    const a=center.clone().add(v(s*.049,.013,0)),c=center.clone().add(v(s*.066,.078,0))
    b.rod(brass,a,c,.026,.021)
    b.rod(gold,c,center.clone().add(v(s*.147,.087,0)),.02,.012)
  }
  b.rod(brass,v(.226,.548,1.33),v(.394,.548,1.33),.022)
  let prev=v()
  for(let i=0;i<=100;i++){
    const t=i*.36,r=.047+.00097*i
    const next=v(-.19+cos(t)*r*1.57,.486+.0014*sin(t*5),1.344+sin(t)*r)
    if(i>0)b.rod(i%3?cord:honey,prev,next,.011,.011,5)
    prev=next
  }
  b.rod(cord,prev,v(.243,.518,1.327),.012)
  b.ring(cord,v(.31,.513,1.33),.089,.014,v(0,1,0))
}

function rowlocks(b:Timber){
  for(const s of [-1,1]){
    const x=s*1.068,z=.598
    b.plank(mahogany,x,.561,z,.133,.036,.196)
    for(const j of [-1,1]) {
      b.bead(gold,v(x,.58,z+j*.079),.014)
      b.rod(brass,v(x,.574,z+j*.043),v(x,.702,z+j*.074),.016,.013)
      b.bead(gold,v(x,.702,z+j*.074),.017)
    }
    b.ring(iron,v(x,.654,z),.057,.011,v(1,0,0))
    // Rope fender lashed to a pair of brass eyes on the gunwale.
    for(const t of [-.361,.573]){
      const root=frame(s,t,1,.084,-.097)
      const a=root.clone().add(v(.018*s,.088,0)), c=root.clone().add(v(.01*s,-.193,0))
      b.rod(cord,a,c,.045,.058,10)
      b.bead(cord,c,.059); b.bead(cord,a,.044)
      for(let i=0;i<8;i++){
        b.ring(i===1||i===6?teal:0xcca267,a.clone().lerp(c,i/7),.044+.012*i/7,.009,v(0,1,0))
      }
      const loop=frame(s,t,1,-.06,.049)
      b.ring(brass,loop,.025,.009,v(0,0,1))
      b.rod(cord,loop,frame(s,t,1,.076,.067),.012)
      b.rod(cord,frame(s,t,1,.076,.067),a,.012)
    }
  }
}

function oar(material:T.Material) {
  const b=new Timber()
  // The local X axis follows the shaft outwards. A long lenticular blade
  // has a ridge down the centre and a pair of painted bands near the tip.
  const shaft=(a:number,e:number,r:number,r2:number,c:number)=>b.rod(c,v(a),v(e),r,r2,12)
  shaft(-.564,1.094,.036,.027,pine)
  shaft(-.66,-.422,.025,.031,oak)
  shaft(-.679,-.651,.034,.031,honey)
  shaft(-.401,-.366,.035,.038,brass)
  shaft(-.125,.159,.042,.042,mahogany)
  for(const i of [-.145,.162])shaft(i,i+.025,.046,.046,gold)
  const stations=[[.887,.021,.026,cedar],[1.076,.096,.028,cedar],[1.36,.119,.024,pine],
    [1.399,.121,.023,cream],[1.525,.124,.021,teal],[1.574,.125,.02,cream],
    [1.659,.12,.018,vermilion],[1.701,.102,.016,oak],[1.72,.032,.012,oak]]
  for(let i=1;i<stations.length;i++){
    const [a,w,h]=stations[i-1],[e,W,H,c]=stations[i]
    for(const s of [-1,1]){
      for(const k of [-1,1]) {
        b.quad(c,v(a,s*w,k*.006),v(a,0,k*h),v(e,0,k*H),v(e,s*W,k*.006))
      }
      b.quad(oak,v(a,s*w,-.006),v(a,s*w,.006),v(e,s*W,.006),v(e,s*W,-.006))
    }
  }
  return b.mesh('Aviron',material)
}

// Same four travelling swells used by the ocean's vertex shader.
export function seaHeight(x:number,z:number,seconds:number) {
  return -3.2 + .115*sin(.54*x+.65*z+seconds*1.21) + .091*sin(-.73*x+.34*z+seconds*1.36)
    + .038*sin(1.37*x+.11*z-seconds*1.69) + .028*sin(-.44*x+1.63*z+seconds*1.92)
}

// A soft contact shadow and broken white ripples follow the water, independently
// of the boat's roll. The whirlpool supplies its own surface and foam.
function wash() {
  const geo=new T.PlaneGeometry(1,1,80,5)
  const {position,uv}=geo.attributes
  for(let i=0;i<position.count;i++){
    const a=uv.getX(i)*PI*2, t=cos(a), distance=uv.getY(i)
    const h=(.41-rise(t))/1.109
    const width=halfBeam(t,h)*(sin(a)>0?1:-1)
    const d=(distance-.29)*1.02
    position.setXYZ(i,width+d*sin(a),-.2,t*(1.93+.26*h+d))
  }
  const clock={value:0}
  const material=new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide,
    uniforms:{clock},
    vertexShader:`
      uniform float clock;
      varying vec2 mark;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        p.y=-3.167+.115*sin(dot(p.xz,vec2(.54,.65))+clock*1.21)
           +.091*sin(dot(p.xz,vec2(-.73,.34))+clock*1.36)
           +.038*sin(dot(p.xz,vec2(1.37,.11))-clock*1.69)
           +.028*sin(dot(p.xz,vec2(-.44,1.63))+clock*1.92);
        mark=uv;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 mark;
      void main(){
        float a=mark.x*6.2831853;
        float jitter=sin(9.*a-1.6*clock)+.61*cos(27.*a-clock)+.33*sin(51.*a+1.4*clock);
        float distance=mark.y+.035*jitter;
        float crest=sin(7.*a+clock)+.65*cos(29.*a-1.8*clock)+.31*jitter;
        float near=1.-smoothstep(.24,.91,mark.y);
        float rim=(1.-smoothstep(.019,.069,abs(distance-.425)))*smoothstep(-.8,.46,crest);
        float curl=(1.-smoothstep(.005,.031,abs(distance-.563-.05*sin(11.*a+clock))))*smoothstep(.3,1.36,-crest);
        float foam=max(rim,curl);
        float alpha=max(.46*near,.9*foam)*smoothstep(.0,.13,mark.y);
        vec3 col=mix(vec3(.002,.124,.23),vec3(.82,1.,1.),foam);
        gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geo,material)
  mesh.name='Écume du canot'
  return {mesh,clock}
}

/** Bow along +Z. Position the common parent 20 cm above mean sea level. */
export function createTender() {
  const group=new T.Group()
  group.name='Canot de bord'
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const b=new Timber()
  hull(b)
  thwarts(b)
  rowlocks(b)
  const starboard=oar(material),port=starboard.clone()
  starboard.position.set(1.068,.654,.598)
  port.position.set(-1.068,.654,.598)
  const wake=wash()
  group.add(b.mesh('Coque à clins',material),starboard,port,wake.mesh)
  function update(progress:number,seconds:number,showWash=true) {
    wake.mesh.visible=showWash
    wake.clock.value=seconds
    const drift=.08*sin(progress*PI)
    const cycle=seconds*1.71
    starboard.rotation.set(-.21,.69+drift+.04*sin(cycle),-.506+.053*sin(cycle+.93),'YZX')
    port.rotation.set(.21,PI-.69-drift+.04*sin(cycle+.74),-.506+.05*sin(cycle+.24),'YZX')
  }
  update(0,0)
  return {group,update}
}
