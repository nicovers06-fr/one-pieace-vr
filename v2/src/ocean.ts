import * as T from 'three'

const waterY = -3.2
const { sin, cos, PI, floor, min, max, pow } = Math
const full = 2 * PI
const sun = new T.Vector3(-7, 11, 7).normalize()

// Fix the seed so the same cloud banks and coastlines return after a seek.
function dice(n: number) {
  return () => (n = (Math.imul(1664525,n)+1013904223) >>> 0) / 4294967296
}

function paintClouds() {
  const rand = dice(31337)
  const ink = document.createElement('canvas')
  const W = ink.width = 4096, H = ink.height = 896
  const p = ink.getContext('2d')!
  const smear = (x:number,y:number,w:number,h:number,fill:string) => {
    p.fillStyle=fill
    p.beginPath()
    p.moveTo(x-w,y)
    p.bezierCurveTo(x-w*.27,y-h*.85,x+w*.16,y-h,x+w,y-h*.42)
    p.bezierCurveTo(x+w*.16,y-h*.1,x+w*.4,y+h*.35,x-w,y)
    p.fill()
  }
  // An unwrapped dome. Repeat ink crossing either edge to avoid a visible seam.
  function wrapped(x:number,width:number,draw:()=>void) {
    for(const delta of [0,-W,W]) {
      if(x+delta+width<0 || x+delta-width>W)continue
      p.save()
      p.translate(x+delta,0)
      draw()
      p.restore()
    }
  }
  for(let i=0;i<60;i++){
    const x=rand()*W, y=H-62-rand()*500
    const width=60+pow(rand(),2)*255,h=1+rand()*8
    wrapped(x,width,()=>{
      p.translate(0,y)
      p.rotate(.12*sin(x*.02))
      smear(0,0,width,h,'rgba(249,254,255,.32)')
      smear(14,3,width*.64,2,'rgba(236,251,255,.38)')
    })
  }
  // Draw soft-edged banks as groups of lobes, then shade clipped forms and wisps.
  function bank(x:number,y:number,w:number,h:number,pale:number) {
    const shape=new Path2D()
    const sides = 18
    const lobes:number[][]=[]
    const peak=(rand()-.5)*.49
    const second=peak < 0 ? .22 : -.22
    const humps=.06+rand()*.48
    function lobe(cx:number,cy:number,rx:number,ry:number) {
      lobes.push([cx,cy,rx,ry])
      shape.moveTo(cx+rx,cy)
      shape.ellipse(cx,cy,rx,ry,0,0,full)
    }
    lobe(0,-h*.075,w*.496,h*.097)
    for(let i=0;i<=sides;i++){
      const u=i/sides-.5
      const factor=pow(max(0,1-Math.abs(u)*2),.36)
      const extent=.14*factor+pow(max(0,1-Math.abs((u-peak)*2.45)),2.5)*.91
        +humps*pow(max(0,1-Math.abs((u-second)*3.1)),1.54)
      const top=min(1,(.875+rand()*.185)*extent)
      const height=h*(top*.95+.02)
      const rx=min(w*(.103+rand()*.071),height*(.56+rand()*.42))
      const shift=rand()*.035
      lobe(w*(u*.87+shift),-height*.532,rx,height*.516)
      if(height>h*.25){
        lobe(w*(u*.87+shift)-rx*.61,-height*.7,rx*.74,height*.245)
        for(let j=0;j<4;j++){
          const side=rand()>.5?1:-1
          lobe(w*(u*.87+shift)+rx*side*(rand()*.4+.61),-height*(.20+rand()*.58),
            rx*(.19+rand()*.24),height*(.12+rand()*.16))
        }
      }
    }
    const marks=Array.from({length:32},()=>[rand()-.5,rand(),rand()])
    wrapped(x,w*1.12,()=>{
      p.translate(0,y)
      p.globalAlpha=pale
      const grad=p.createLinearGradient(0,-h,0,0)
      grad.addColorStop(0,'#fffef1')
      grad.addColorStop(.4,'#ffffff')
      grad.addColorStop(.85,'#e1f6ff')
      grad.addColorStop(1,'#a5cfef')
      p.fillStyle=grad
      p.fill(shape)
      p.save()
      p.clip(shape)
      lobes.forEach(([a,b,r,s],i)=>{
        if(i%3!==0 || s<5)return
        p.fillStyle='rgba(134,177,226,.22)'
        p.beginPath()
        p.ellipse(a-r*.16,b+s*.21,r*.849,s*.75,-.28,0,PI)
        p.bezierCurveTo(a-r*.45,b+s*.84,a+r*.21,b+s*.39,a+r*.64,b+s*.014)
        p.closePath()
        p.fill()
      })
      for(const [a,b,c] of marks){
        const m=w*.18*(c+.29)
        smear(a*w,-b*h*.20,m,1+h*.065,b<.5?'rgba(75,144,210,.16)':'rgba(249,255,255,.44)')
      }
      p.restore()
      for(let j=0;j<8;j++){
        const [u,v,t]=marks[j]
        smear(w*u,-h*(v*.28-.016),w*(.09+t*.3),1+h*.021,'rgba(255,255,255,.45)')
      }
    })
  }
  for(let i=0;i<32;i++) bank((i+.38*rand())*128,H-2-rand()*21,180+rand()*260,23+rand()*55,.79)
  for(const [x,y,w,h] of [
    [135,41,493,245],[460,75,387,84],[770,44,460,307],[1144,19,508,137],
    [1515,95,452,163],[1889,13,436,198],[2214,77,552,312],
    [2531,48,366,97],[2709,36,424,239],[3179,64,524,83],
    [3460,76,564,296],[3926,13,382,154],
  ]) bank(x,H-y,w,h,.99)
  for(let i=0;i<50;i++){
    const x=rand()*W, y=H-(rand()*127+28),w=rand()*144+54
    wrapped(x,w,()=>smear(0,y,w,w*.02,'rgba(255,255,253,.67)'))
  }
  const tex=new T.CanvasTexture(ink)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=T.RepeatWrapping
  return tex
}

function makeSky(clock:T.IUniform<number>){
  const sky=new T.Mesh(new T.SphereGeometry(1,48,20),new T.ShaderMaterial({
    uniforms:{clock,clouds:{value:paintClouds()},sun:{value:sun}},
    depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec3 ray;
      varying vec2 coord;
      void main(){
        ray=position;
        coord=uv;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
        gl_Position=clip.xyww;
      }
    `,
    fragmentShader:`
      varying vec3 ray;
      varying vec2 coord;
      uniform vec3 sun;
      uniform sampler2D clouds;
      uniform float clock;
      void main(){
        vec3 n=normalize(ray);
        float h=clamp(n.y,0.,1.);
        vec3 zenith=vec3(.007,.15,.58);
        vec3 horizon=vec3(.67,.932,.99);
        vec3 air=mix(horizon,vec3(.052,.554,1.),smoothstep(.0,.365,h));
        air=mix(air,zenith,smoothstep(.22,.965,h));
        float glare=max(dot(n,sun),0.);
        air+=vec3(.64,.53,.42)*pow(glare,24.)+vec3(.19,.12,.1)*pow(glare,4.);
        air=mix(air,vec3(1.,.992,.862),smoothstep(.9982,.9987,glare));
        vec4 puff=texture2D(clouds,vec2(coord.x+clock*.00084,(coord.y-.5)*2.17));
        float fade=smoothstep(.002,.047,h)*(1.-smoothstep(.87,.99,h));
        vec3 colour=mix(air,puff.rgb,puff.a*fade);
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }
    `
  }))
  sky.frustumCulled=false
  sky.renderOrder=99
  sky.name='Dôme de nuages'
  return sky
}

// Tileable multi-frequency noise packed into RGBA: broad undulations and fine glints.
function oceanPattern(){
  const n=256, r=dice(930)
  const bytes=new Uint8Array(n*n*4)
  function layer(k:number){
    const grid=Float32Array.from({length:k*k},()=>r())
    return (u:number,v:number)=>{
      const x=u*k,y=v*k,a=floor(x),b=floor(y)
      let f=x-a,g=y-b
      f=f*f*(3-2*f);g=g*g*(3-2*g)
      const a2=(a+1)%k,b2=(b+1)%k
      return (grid[a+b*k]*(1-f)+grid[a2+b*k]*f)*(1-g)
        +(grid[a+b2*k]*(1-f)+grid[a2+b2*k]*f)*g
    }
  }
  const a=layer(9), b=layer(19), c=layer(32), d=layer(79), e=layer(112)
  for(let i=0;i<n*n;i++){
    const u=(i%n)/n,v=floor(i/n)/n
    const low=a(u,v),mid=b(u,v),slope=c(u,v),high=d(u,v),fine=e(u,v)
    bytes[i*4]=(low*.6+mid*.28+slope*.12)*255
    bytes[i*4+1]=(slope*.6+high*.28+fine*.12)*255
    bytes[i*4+2]=(mid*.53+high*.35+fine*.12)*255
    bytes[i*4+3]=fine*255
  }
  const tex=new T.DataTexture(bytes,n,n,T.RGBAFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.needsUpdate=true
  return tex
}

function makeOcean(clock:T.IUniform<number>){
  const g=new T.PlaneGeometry(2,2,96,96).rotateX(-PI*.5)
  const p=g.attributes.position
  const spread=(v:number)=>v*(43+475*pow(Math.abs(v),3.7))
  for(let i=0;i<p.count;i++)p.setXYZ(i,spread(p.getX(i)),waterY,spread(p.getZ(i)))
  return seaMesh(clock,g)
}

// The whirlpool uses a radial mesh and keeps the same swells and reflections outside the funnel.
export function seaMesh(clock:T.IUniform<number>,g:T.BufferGeometry,swirl?:{
  varyings:string,vertex:string,fragment:string
}){
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{clock,sun:{value:sun},pattern:{value:oceanPattern()}},
    vertexShader:`
      varying vec3 atSea;
      varying vec2 slopes;
      uniform float clock;
      ${swirl?.varyings ?? ''}
      void swell(vec2 k,float amp,float velocity){
        float a=dot(atSea.xz,k)+clock*velocity;
        atSea.y+=amp*sin(a);
        slopes+=k*amp*cos(a);
      }
      void main(){
        atSea=position;
        slopes=vec2(0.);
        swell(vec2(.54,.65),.115,1.21);
        swell(vec2(-.73,.34),.091,1.36);
        swell(vec2(1.37,.11),.038,-1.69);
        swell(vec2(-.44,1.63),.028,1.92);
        ${swirl?.vertex ?? ''}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(atSea,1.);
      }
    `,
    fragmentShader:`
      varying vec3 atSea;
      varying vec2 slopes;
      uniform sampler2D pattern;
      uniform float clock;
      uniform vec3 sun;
      ${swirl?.varyings ?? ''}
      void main(){
        vec2 p=atSea.xz;
        vec3 eye=cameraPosition-atSea;
        vec3 v=normalize(eye);
        float dist=length(eye);
        vec4 a=texture2D(pattern,p*vec2(.021,.029)+clock*vec2(.005,.007));
        vec4 b=texture2D(pattern,p*vec2(.019,.051)+a.br*.105+clock*vec2(-.004,.012));
        vec4 c=texture2D(pattern,p*vec2(.04,.033)-a.rg*.11+clock*vec2(.011,-.008));
        vec2 slope=slopes+.365*(b.rg+c.gb-1.);
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        float field=a.r*.36+b.r*.30+c.b*.17+a.g*.17+dot(slope,vec2(.18,-.21));
        vec3 trough=vec3(.003,.166,.44);
        vec3 blue=vec3(.006,.41,.682);
        vec3 crest=vec3(.016,.68,.776);
        vec3 col=mix(trough,blue,smoothstep(.215,.51,field));
        col=mix(col,crest,smoothstep(.46,.79,field));
        float fresnel=1.-clamp(dot(v,n),0.,1.);
        float farWater=smoothstep(42.,210.,dist);
        col=mix(col,vec3(.019,.234,.528),farWater*.89);
        col=mix(col,vec3(.22,.64,.965),fresnel*fresnel*.34);
        col+=vec3(.002,.08,.019)*smoothstep(.46,.52,a.b);
        float sky=dot(reflect(-v,n),sun);
        col+=vec3(.34,.32,.28)*smoothstep(.746,.985,sky);
        float foam=a.g*.16+b.b*.32+c.r*.2+a.r*.32+.088*c.a-.06;
        float line=1.-smoothstep(.002,.022,abs(foam-.646));
        float speck=b.a*.16+c.g*.26+a.b*.26+b.r*.32;
        float light=speck+dot(slope,vec2(.183,.113))+.095*smoothstep(.7,.99,sky);
        float white=max(smoothstep(.746,.781,light),smoothstep(.975,.993,sky));
        float near=1.-smoothstep(42.,146.,dist);
        col=mix(col,vec3(.26,.86,.898),near*(.60*line+.33*smoothstep(.61,.71,foam)));
        col=mix(col,vec3(.99,1.,.942),near*white);
        ${swirl?.fragment ?? ''}
        col=mix(col,vec3(.172,.502,.782),smoothstep(163.,427.,dist));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `
  }))
  mesh.name='Houle et reflets'
  return mesh
}

type Pos = [number,number,number]
function islets(){
  const rand=dice(4511)
  const coords:number[]=[],colours:number[]=[]
  const fog=new T.Color(0x9addea),sunny=new T.Color(0xffedc4)
  const a=new T.Vector3(), b=new T.Vector3(),n=new T.Vector3(),rgb=new T.Color()
  function tri(A:Pos,B:Pos,C:Pos,col:number,tint:number){
    a.set(B[0]-A[0],B[1]-A[1],B[2]-A[2])
    b.set(C[0]-A[0],C[1]-A[1],C[2]-A[2])
    n.crossVectors(a,b).normalize()
    const l=max(0,n.dot(sun))
    rgb.set(col).multiplyScalar(.658+l*.46)
    rgb.lerp(sunny,.047*l)
    rgb.lerp(fog,tint)
    coords.push(...A,...B,...C)
    for(let i=0;i<3;i++)colours.push(rgb.r,rgb.g,rgb.b)
  }
  function stack(x:number,z:number,r:number,h:number,tint:number,tree=false){
    const count=tree?5:13
    const base=rand()*full
    const vectors=Array.from({length:count},(_,i)=>{
      const theta=base+i*full/count
      return [cos(theta)*(.82+.24*rand()),sin(theta)*(.68+.36*rand()),rand()*(tree ? .17 : .28)]
    })
    const peak=tree?1:.64+rand()*.44
    const crag=.14+rand()*.2
    const layers=tree
      ? [[.02,.76,0],[.66,.97,0x286733]]
      : [[-.52,1,0],[.057,1.08,0x687a80],[crag,.94,0x958265],
         [.71,.71*peak,0x6a7166],[.81,.75*peak,0x375c4f],[1,.45*peak,0x559629]]
    const lean=tree ? .07 : (rand()-.5)*.76
    let ring:Pos[]=[]
    for(const [delta,size,tone] of layers){
      const row:Pos[]=vectors.map(([dx,dz,bump])=>[
        x+r*(dx*size+delta*lean), waterY+(delta-bump*min(delta,.95))*h,
        z+r*dz*size])
      if(ring.length){
        for(let i=0;i<count;i++){
          const j=(i+1)%count
          tri(ring[i],row[i],row[j],tone,tint)
          tri(ring[i],row[j],ring[j],tone,tint)
        }
      }
      ring=row
    }
    for(let j=0;j<count;j++){
      tri(ring[j],[x+lean*r,waterY+h,z],ring[(j+1)%count],tree ? 0x7caf41 : 0x8bc65c,tint)
    }
    return [x+lean*r,z]
  }
  function palm(x:number,z:number,h:number,tint:number){
    const mid:Pos=[x+h*.04,waterY+h*.64,z]
    const top:Pos=[x+h*.24,waterY+h,z]
    const offset:Pos=[x+h*.1,mid[1],z+.02*h]
    tri([x-h*.05,waterY,z],mid,offset,0x806344,tint)
    tri([x-h*.05,waterY,z],offset,[x+h*.04,waterY,z],0x775332,tint)
    tri(mid,top,offset,0x7b6242,tint)
    for(let i=0;i<8;i++){
      const direction=(i+rand()*.27)/8*full, dx=cos(direction),dz=sin(direction)
      const mid=h*(.12+rand()*.12)
      const l:Pos=[top[0]+(dx*.24+dz*.076)*h,top[1]+mid,top[2]+(dz*.24-dx*.076)*h]
      const r:Pos=[top[0]+(dx*.24-dz*.076)*h,top[1]+mid,top[2]+(dz*.24+dx*.076)*h]
      const tip:Pos=[top[0]+dx*.5*h,top[1]+mid-h*(.18+rand()*.2),top[2]+dz*.5*h]
      tri(top,r,l,0x476823,tint)
      tri(tip,l,r,0x599018,tint)
    }
  }
  // Faceted cliffs with a sand shelf, broken outcrops and clustered tree crowns.
  for(const [x,z,r,h] of [[-114,-184,19,20],[117,-193,22,32],[215,-49,14,24],
      [213,131,29,38],[9,265,24,28],[-181,152,27,42],[-231,-11,21,11]]){
    const tangent=Math.atan2(z,x)+PI/2
    const tint=.155+.00115*(Math.hypot(x,z)-142)
    const start=coords.length
    const summit=rand()*2.5-1.25
    for(let i=-4;i<=4;i++){
      const radius=.33+rand()*.46
      const u=r*(i*.54+(rand()-.5)*.34)
      const xi=x+u*cos(tangent)+(rand()-.5)*8, zi=z+u*sin(tangent)+(rand()-.5)*8
      const height=h*max(.1,1-Math.abs(i-summit)*.25)*(.54+.83*rand())
      const [tx,tz]=stack(xi,zi,r*radius,height,tint)
      for(let j=0;j<5;j++){
        const a=rand()*full
        const base=coords.length
        stack(tx+cos(a)*r*radius*.35,tz+sin(a)*r*radius*.26,1.5+rand()*2.8,2.5+rand()*3.7,tint,true)
        for(let k=base+1;k<coords.length;k+=3)coords[k]+=height*.79-1
      }
      if(i%2!==0)continue
      const bank=rand()*.27+.60
      for(let j=0;j<3;j++){
        const w=u+(rand()-.5)*14, depth=bank*r+rand()*2
        const px=x+w*cos(tangent)-depth*sin(tangent)
        const pz=z+w*sin(tangent)+depth*cos(tangent)
        if(j===0)stack(px,pz,4+rand()*4,3+rand()*6,tint)
        else palm(px,pz,4+rand()*6,tint)
      }
    }
    // A flat tidal shelf softens the intersection with the waves.
    const point=(a:number,scale:number):Pos=>{
      const rad=1+.049*cos(a*14),width=2.80*r*rad,depth=1.29*r*rad
      return [
        x+(cos(a)*width*cos(tangent)-sin(a)*depth*sin(tangent))*scale,
        waterY+(.81-scale*.73), z+(cos(a)*width*sin(tangent)+sin(a)*depth*cos(tangent))*scale]
    }
    for(let i=0;i<55;i++){
      const a=i/55*full
      const b=(i+1)/55*full
      tri([x,waterY+.83,z],point(b,1),point(a,1),0xf5db89,tint)
      tri(point(a,1),point(b,1),point(b,1.08),0xd3ffef,tint*.3)
      tri(point(a,1),point(b,1.08),point(a,1.08),0xd3ffef,tint*.3)
    }
    for(let k=start+1;k<coords.length;k+=3){
      // Solid lower rims continue below the lowest trough.
      if(coords[k]<waterY-1)coords[k]=waterY-2.2
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  m.name='Îlots et falaises'
  return m
}

function flyingGulls(){
  const pts:number[]=[],rgb:number[]=[]
  const white=0xfff9df,grey=0xd4e0ea,black=0x284058
  function triangle(a:Pos,b:Pos,c:Pos,shade:number){
    pts.push(...a,...b,...c)
    const color=new T.Color(shade)
    for(let k=0;k<3;k++)rgb.push(color.r,color.g,color.b)
  }
  for(const s of [-1,1]){
    const back:Pos=[0,.034,-.176],belly:Pos=[0,-.071,.032],head:Pos=[0,.115,.202],neck:Pos=[s*.067,.011,.078]
    triangle(back,neck,belly,grey)
    triangle(back,head,neck,white)
    triangle(head,neck,[0,.02,.22],white)
    triangle(neck,belly,[0,.02,.22],grey)
    triangle([0,.02,.212],[s*.036,.079,.186],[0,.049,.317],0xf3b736)
    triangle(back,belly,[s*.126,.016,-.307],grey)
    triangle(back,[0,.023,-.302],[s*.126,.016,-.307],white)
    const wrist:Pos=[s*.387,.134,.12], elbow:Pos=[s*.28,.104,-.125]
    const wing:Pos=[s*.635,.072,.054],trim:Pos=[s*.59,.086,-.072]
    triangle(back,neck,elbow,grey)
    triangle(neck,elbow,wrist,white)
    triangle(elbow,wrist,wing,white)
    triangle(elbow,wing,trim,grey)
    triangle(wing,trim,[s*.832,-.026,-.058],black)
  }
  const count=9,geo=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(pts.length*count),3)
  positions.setUsage(T.DynamicDrawUsage)
  const colors=new Float32Array(rgb.length*count)
  for(let i=0;i<count;i++)colors.set(rgb,i*rgb.length)
  geo.setAttribute('position',positions)
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  const flock=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  flock.name='Goélands'
  flock.frustumCulled=false
  const p=new T.Vector3(),rot=new T.Euler(),orientation=new T.Quaternion()
  const update=(s:number)=>{
    for(let i=0;i<count;i++){
      const r=31+i*3.1,phase=i*.219+(i%3)*1.71
      const angle=phase+s*(.135-.0041*i)
      const x=r*sin(angle),z=-r*cos(angle)-9
      const y=8.9+i*.76+1.71*sin(2*angle)
      const beat=sin(8.9*s+phase*6)*pow(max(0,cos(s*1.35+phase)),.67)
      const glide=.162*sin(s*.79+phase)
      rot.set(-.087*cos(2*angle),PI/2-angle,.12*sin(s*.6+phase)-.164,'YXZ')
      orientation.setFromEuler(rot)
      const tip=.17*sin(8.9*s+phase*6-.92)
      for(let k=0;k<pts.length;k+=3){
        const span=Math.abs(pts[k])
        const lift=max(0,span-.071)*(.49*beat+glide)+max(0,span-.4)*tip
        p.set(pts[k],pts[k+1]+lift,pts[k+2]).applyQuaternion(orientation)
        positions.setXYZ((k+i*pts.length)/3,x+p.x,y+p.y,z+p.z)
      }
    }
    positions.needsUpdate=true
  }
  return {flock,update}
}

export function createOcean(){
  const group=new T.Group()
  group.name='Mer ouverte'
  const clock={value:0},birds=flyingGulls(),sea=makeOcean(clock)
  group.add(makeSky(clock),sea,islets(),birds.flock)
  function update(seconds:number,whirlpool=false){
    clock.value=seconds
    sea.visible=!whirlpool
    birds.update(seconds)
  }
  update(0)
  return {group,update}
}
