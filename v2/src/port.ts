import * as T from 'three'

type Point = [number,number,number]
type Item = { m:T.Matrix4; color:number }
const {PI, sin,cos}=Math
const TAU=2*PI
const wood=0x9e5731, cedar=0x683722, honey=0xc87e41, ebony=0x412932,
      brass=0xedac39, gold=0xffd671, cream=0xffebc6, white=0xfff9e3,
      black=0x253343, teal=0x328c8e, wine=0x992d35, red=0xde4c36

/** Port square. The same small set of instanced geometries serves every façade and spectator. */
export function createPort(){
  const group=new T.Group()
  group.name='Place du port'
  let seed=44111
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=<U>(items:U[])=>items[Math.floor(rand()*items.length)]
  const pose=(x:number,y:number,z:number,ry=0,rz=0,rx=0)=>new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z)
  const block=new T.BoxGeometry()
  const drum=new T.CylinderGeometry(.5,.5,1,9)
  const pillar=new T.CylinderGeometry(.5,.5,1,16)
  const cone=new T.CylinderGeometry(.37,.5,1,9)
  const dome=new T.SphereGeometry(.5,16,6,0,TAU,0,PI/2)
  const ball=new T.SphereGeometry(.5,9,6)
  const bud=new T.IcosahedronGeometry(.5,0)
  const disc=new T.CylinderGeometry(.5,.5,1,32)
  const shadeGeo=new T.PlaneGeometry(1,1).rotateX(-PI/2)
  const cloth=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const diffuse=new T.MeshLambertMaterial()
  const batches=new Map<T.BufferGeometry,Item[]>()
  const v=(p:Point)=>new T.Vector3(...p)
  let frame=new T.Matrix4()
  function place(g:T.BufferGeometry,c:number,x:number,y:number,z:number,w:number,h:number,d:number,ry=0,rz=0,rx=0){
    const m=pose(x,y,z,ry,rz,rx).scale(new T.Vector3(w,h,d)).premultiply(frame)
    if(!batches.has(g))batches.set(g,[])
    const entry={m,color:c}
    batches.get(g)!.push(entry);return entry
  }
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,rx=0)=>place(block,c,x,y,z,w,h,d,0,rz,rx)
  const round=(c:number,x:number,y:number,z:number,w:number,h=w,d=w,g:T.BufferGeometry=drum)=>place(g,c,x,y,z,w,h,d)
  const shade=(x:number,z:number,w:number,d:number,y=.014)=>place(shadeGeo,0xffffff,x,y,z,w,1,d)
  function beam(c:number,a:Point,b:Point,w:number,d=w,circular=false){
    const A=v(a),B=v(b),m=A.clone().lerp(B,.5),len=A.distanceTo(B)
    const p=place(circular?drum:block,c,0,0,0,1,1,1)
    p.m.compose(m,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize()),new T.Vector3(w,len,d)).premultiply(frame)
  }
  const xyz:number[]=[],colors:number[]=[]
  function tri(c:number,a:Point,b:Point,d:Point){
    const color=new T.Color(c)
    for(const p of [a,b,d]){
      const transformed=v(p).applyMatrix4(frame)
      xyz.push(...transformed.toArray());colors.push(...color.toArray())
    }
  }
  function texture(size:number,draw:(ctx:CanvasRenderingContext2D)=>void){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size
    draw(canvas.getContext('2d')!)
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
    return map
  }
  const soft=texture(64,c=>{
    const col=c.createRadialGradient(32,32,1,32,32,32)
    col.addColorStop(0,'rgba(49,16,19,.61)');col.addColorStop(1,'rgba(66,26,21,0)')
    c.fillStyle=col;c.fillRect(0,0,64,64)
  })
  const ao=new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  const stones=texture(1024,c=>{
    c.fillStyle='#b79877';c.fillRect(0,0,1024,1024)
    for(let i=0;i<32;i++)for(let j=-1;j<16;j++){
      const x=j*64+(i%2)*32,y=i*32
      c.fillStyle=pick(['#f2d5a5','#edd1a5','#e7c698','#e9c89a','#e3c195','#eacb9f'])
      c.beginPath();c.roundRect(x+1.6,y+1.4,61.8,29.8,rand()*4+1);c.fill()
      c.fillStyle='#fff2d3';c.fillRect(x+5,y+2,49,1.3)
      for(let k=0;k<20;k++){c.fillStyle=rand()<.52?'#fff5d452':'#80522c2a';c.fillRect(x+rand()*61,y+rand()*29,2.4,1.3)}
    }
  })
  stones.wrapS=stones.wrapT=T.RepeatWrapping;stones.repeat.set(5,5);stones.anisotropy=4
  const paving=new T.Mesh(new T.PlaneGeometry(49,49).rotateX(-PI/2),new T.MeshLambertMaterial({map:stones}))
  paving.receiveShadow=true;group.add(paving)
  box(0xb28160,0,-2.36,0,49,4.7,49)
  // Processional aisle and inlaid stone edging.
  for(const s of [-1,1]){
    for(const [x,w,c] of [[1.14,.065,0xe1b575],[1.27,.14,0xb98758],[1.4,.065,0xf6dfb1],[7.24,.15,cream]]){
      box(c,s*x,.001,0,w,.006,44)
    }
    for(let i=0;i<36;i++)place(block,0xa77952,s*1.27,.006,-13+i*.67,.129,.004,.129,.785)
  }
  function windowAt(x:number,y:number,clr:number,shutters:boolean){
    box(cream,x,y,.015,1.29,1.95,.09)
    box(0x5f3b2b,x,y,.09,1.07,1.73,.11)
    box(0x326173,x,y,.169,.92,1.6,.035)
    box(0x5999a5,x,y+.31,.194,.91,.6,.025)
    box(cream,x,y,.209,.049,1.62,.052);box(cream,x,y+.08,.209,.973,.064,.052)
    box(cream,x,y-.98,.16,1.45,.111,.356)
    if(shutters)for(const d of [-1,1]){
      box(clr,x+d*.846,y,.118,.461,1.842,.128)
      for(const h of [-.61,0,.61])box(black,x+d*.846,y+h,.192,.45,.041,.045)
    }
  }
  const pastel=[0xf1ad64,0xf0cd88,0xe47c58,0x88b6ae,0xe6a286,0xffdb9f,0xe29569]
  function house(w:number,h:number,tone:number){
    const blinds=pick([0x316574,0x3e7977,0x924336,0x467687])
    const roof=pick([0xb34b33,0xbd5030,0xca593b,0xbb432a])
    box(tone,0,h/2,-3.22,w-.035,h,6.45)
    box(0xcb9b71,0,.27,.12,w,.54,.24)
    for(let i=0;i<2;i++){
      const d=i*2-1
      box(0xfce2ad,d*(w/2-.157),h/2,.055,.245,h,.128)
      for(let p=0;p<4;p++)box(cream,d*(w/2-.21),.89+p*.7,.112,.357,.35,.148)
    }
    const bays=Math.floor(w/2.1), levels=Math.round((h-3.1)/3.03)
    for(let f=0;f<levels;f++){
      const y=4.54+f*3.03
      for(let i=0;i<bays;i++)windowAt((i+.5-bays/2)*(w-.31)/bays,y,blinds,rand()<.78)
      box(cream,0,y-1.42,.09,w,.134,.21)
      if(rand()<.56) {
        box(0x764d3b,0,y-1.107,.369,w-.79,.18,.91)
        for(const d of [-1,1])box(black,0,y-.71+d*.282,.801,w-.88,.058,.06)
        for(let i=0;i<16;i++)box(black,(w-.91)*(i/15-.5),y-.663,.811,.045,.737,.05)
        for(const x of [-1.57,1.38]){
          box(0xb55032,x,y-.87,.566,.874,.326,.418)
          for(let i=0;i<6;i++)round(i%3?0x4b8749:0xec5549,x+(i-2.5)*.136,y-.65+rand()*.16,.58,.326,.451,.34,bud)
        }
      }
    }
    box(0x51353a,0,1.49,.129,w-1.23,2.83,.21)
    box(0x224c57,0,1.48,.24,w-1.48,2.59,.138)
    for(const s of [-1,1]){
      box(wood,s*.77,1.4,.362,.14,2.74,.16)
      box(blinds,s*(w/4+.184),.527,.357,w/2-1.26,.866,.106)
    }
    box(wine,0,1.314,.393,1.348,2.57,.14)
    box(0x5c3428,0,1.816,.478,.92,1.126,.04)
    round(brass,.465,1.1,.505,.108,.119,.149,bud)
    const awning=pick([teal,wine,0xe99624,0xca483b])
    const n=13,b=(w-.62)/n
    for(let i=0;i<n;i++){
      const col=i%2?white:awning
      const x=(i-(n-1)/2)*b
      box(col,x,2.85,.735,b+.003,.088,1.656,0,.404)
      box(col,x,2.392,1.487,b+.002,.248,.076)
      tri(col,[x-b/2,2.27,1.502],[x+b/2,2.27,1.502],[x,2.128,1.502])
    }
    for(let d=-1;d<=1;d+=2){
      const x=d*(w/2-.43)
      beam(wood,[x,1.81,.12],[x,2.5,1.422],.076)
    }
    box(cream,0,h-.3,-3.2,w+.11,.29,6.81)
    box(cedar,0,h-.074,-3.2,w+.31,.19,7.17)
    for(const d of [-1,1]){
      box(roof,0,h+.76,-3.2+d*1.91,w+.362,.2,4.23,0,d*.427)
      for(let j=0;j<7;j++){
        box(0xe27443,0,h+.07+.23*j,-3.2+d*(3.74-.507*j),w+.406,.084,.162,0,d*.425)
      }
    }
    for(const s of [-1,1]){
      const x=s*(w/2+.011)
      tri(tone,[x,h,.26],[x,h,-6.76],[x,h+1.58,-3.2])
    }
    box(0xe67747,0,h+1.68,-3.2,w+.4,.164,.243)
    const cx=(rand()-.5)*w*.71
    box(tone,cx,h+1.337,-1.7,.624,1.971,.65)
    box(roof,cx,h+2.36,-1.7,.821,.23,.816)
    shade(0,.27,w*1.701,3.8)
  }
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      frame=pose(s*9.42,0,-.8+i*7.35,-s*PI/2)
      house(7.33,6.25+3.03*pick([0,1,1,2]),pick(pastel))
    }
    frame=pose(s*6.66,0,-16.029)
    house(6.022,6.25+3.03*(s===1?1:0),pick(pastel))
    frame=pose(s*6.65,0,17.4,PI)
    house(6.075,9.28,pick(pastel))
  }
  function clocktower(){
    box(0xf1aa64,0,6.88,0,3.84,13.76,3.84)
    for(const y of [8.44,12.61,13.06])box(cream,0,y,0,4.289,.282,4.29)
    for(const i of [-1,1])for(const j of [-1,1]){
      box(cream,1.69*i,11.56,1.69*j,.513,8.287,.531)
      round(brass,1.69*i,15.46,1.69*j,.734,.285,.731)
    }
    const root=frame.clone()
    for(let side=0;side<4;side++){
      frame=root.clone().multiply(pose(0,0,0,side*PI/2))
      place(disc,black,0,10.63,1.986,2.999,.233,2.999,0,0,PI/2)
      place(disc,gold,0,10.63,2.106,2.73,.082,2.73,0,0,PI/2)
      place(disc,cream,0,10.63,2.165,2.535,.092,2.535,0,0,PI/2)
      for(let i=0;i<12;i++){
        const a=i*PI/6
        box(cedar,1.061*sin(a),10.63+1.061*cos(a),2.238,.073,.238,.062,-a)
      }
      beam(black,[0,10.63,2.268],[-.733,11.01,2.268],.095)
      beam(black,[0,10.63,2.268],[.326,11.55,2.268],.076)
      round(brass,0,10.63,2.3,.24,.24,.24,ball)
    }
    frame=root
    box(0xe7b566,0,15.6,0,4.212,.369,4.212)
    round(teal,0,15.76,0,4.423,4.495,4.423,dome)
    round(brass,0,18.11,0,.592,.592,.592,ball)
    round(cedar,0,19.1,0,.117,2.43)
    round(0x854630,0,14.32,0,1.48,1.128,1.48,cone)
    round(brass,0,13.763,0,1.659,.211)
  }
  frame=pose(-6.34,0,-18.68)
  clocktower()
  frame=pose(0,0,0)
  const height=4.38,z=-5
  const ropes=0xb48454
  function platform(){
    shade(0,z,9.2,6.85)
    for(const d of [-1,1]){
      for(const s of [-1,1]){
        const x=2.57*s, a=z+1.34*d
        box(cedar,x,2.19,a,.382,4.39,.38)
        for(let j=0;j<2;j++)box(ebony,x,.818+j*2.83,a,.436,.179,.438)
        for(let j=0;j<6;j++)round(ropes,x,3.782+j*.045,a,.57,.047,.57,pillar)
        box(honey,x,.171,a,.52,.362,.52)
        beam(wood,[x,.704,a],[0,3.864,a],.213,.199)
        beam(honey,[x,1.151,a],[x,3.955,z-d*1.33],.189,.216)
        shade(x,a,1.179,1.017)
      }
      box(wood,0,3.975,z+1.51*d,6.252,.354,.247)
      box(honey,0,.632,z+1.389*d,5.891,.219,.19)
      box(wood,d*2.709,3.843,z,.248,.31,3.59)
      for(let i=-1;i<2;i++){
        const x=d*3.05,a=z+1.632*i
        round(cedar,x,4.85,a,.197,1.151)
        round(gold,x,5.453,a,.235,.239,.238,ball)
      }
      for(const y of [4.689,5.17])box(honey,d*3.055,y,z,.097,.083,3.316)
      // Side stairs descend toward the back.
      for(let i=0;i<13;i++){
        const x=d*2.249,a=z-2.146-i*.328
        box(wood,x,4.1-.324*i,a,1.43,.164,.352)
        if(i%3===0)box(cedar,d*2.941,4.625-.324*i,a,.114,1.124,.113)
      }
      for(const s of [-1,1]){
        const x=d*2.249+.585*s
        beam(cedar,[x,4.204,z-1.828],[x,.126,z-5.995],.203,.239)
      }
      beam(honey,[d*2.941,5.341,z-1.609],[d*2.941,1.221,z-6.089],.116,.13)
    }
    for(let i=0;i<17;i++)box(i%2?honey:wood,0,height-.1,z+(i-8)*.23,6.523,.183,.222)
    box(ebony,0,height-.169,z+1.99,6.715,.255,.229)
    box(honey,0,height-.036,z+2,6.74,.089,.261)
    box(brass,0,4.102,z+2.114,6.67,.031,.023)
    for(let n=-7;n<=7;n++)round(brass,n*.442,4.204,z+2.102,.076,.073,.045,bud)
    banner(0,4.39,z+2.166,1.998,2.24,wine)
    for(const s of [-1,1])banner(s*2.057,4.37,z+2.142,.846,1.221,teal)
    for(let i=-5;i<=5;i++){
      const x=i*.478
      if(Math.abs(x)<.87||Math.abs(x)>1.91)continue
      tri(red,[x-.221,4.16,z+2.095],[x+.221,4.16,z+2.095],[x,3.556,z+2.095])
    }
  }
  function banner(x:number,y:number,a:number,w:number,h:number,col:number){
    box(col,x,y-h/2,a,w,h,.031)
    tri(col,[x-.5*w,y-h,a],[x+.5*w,y-h,a],[x,y-h-w*.323,a])
    for(const d of [-1,1]){
      box(gold,x+.431*w*d,y-h/2,a+.023,.022*w,h,.01)
      beam(gold,[x+.431*w*d,y-h,a+.023],[x,y-h-.273*w,a+.023],.025*w,.014)
    }
    const cy=y-.609*h
    place(disc,brass,x,cy,a+.039,w*.619,.03,w*.619,0,0,PI/2)
    place(disc,col,x,cy,a+.06,w*.559,.02,w*.559,0,0,PI/2)
    for(let i=0;i<8;i++){
      const t=TAU*i/8,r=(i%2?.228:.397)*w
      tri(i%2?brass:cream,[x-sin(t)*.077*w,cy+cos(t)*.077*w,a+.087],[x+cos(t)*r,cy+sin(t)*r,a+.087],[x+sin(t)*.077*w,cy-cos(t)*.077*w,a+.087])
    }
    round(ebony,x,cy,a+.088,.122*w,.122*w,.061*w,ball)
  }
  platform()
  // Rigging dresses either side of the square, keeping the view of the speaker clear.
  for(const s of [-1,1]){
    for(const z0 of [-5.479,-12.2,12.58]){
      const x=s*4.12
      round(wood,x,4.441,z0,.165,8.885)
      round(gold,x,8.91,z0,.239,.279,.239,ball)
      round(black,x,.344,z0,.409,.688)
      round(brass,x,.688,z0,.431,.091)
      const point=(u:number):Point=>[x+4.989*u*s,8.61-1.534*u-.719*sin(u*PI),z0+5.88*u]
      for(let i=0;i<11;i++){
        const a=point(i/11),b=point((i+1)/11),p=point((i+.5)/11)
        beam(cedar,a,b,.032,.032,true)
        p[1]-=.72;p[0]+=.146
        tri([red,white,teal,gold][i%4],a,b,p)
      }
    }
  }
  const flaps:((t:number)=>void)[]=[]
  function flag(x:number,y:number,z:number,c:number,dir:number,scale:number){
    const g=new T.PlaneGeometry(1,1,13,5)
    const coords=g.attributes.position
    const map=texture(128,ctx=>{
      ctx.fillStyle='#'+c.toString(16).padStart(6,'0');ctx.fillRect(0,0,128,128)
      ctx.fillStyle='#fce09b';ctx.fillRect(0,7,128,3);ctx.fillRect(0,118,128,3)
      ctx.beginPath();ctx.arc(57,64,26,0,TAU);ctx.lineWidth=3;ctx.strokeStyle='#ffde90';ctx.stroke()
      ctx.beginPath()
      for(let i=0;i<=16;i++){const a=i*PI/8,r=i%2?7:i%4?21:34;ctx.lineTo(57+cos(a)*r,64+sin(a)*r)}
      ctx.fill()
    })
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,map}))
    mesh.position.set(x,y,z);mesh.frustumCulled=false;group.add(mesh)
    const pos=g.attributes.uv
    flaps.push(t=>{
      for(let i=0;i<pos.count;i++){
        const u=pos.getX(i),v=pos.getY(i),a=u*8+v*1.1-t*3.48+z*.524
        coords.setXYZ(i,scale*dir*(2.33*u+.121*u*cos(a)),scale*(v*1.41-.196*u+.123*u*sin(a*.74)),scale*u*(.26*sin(a)+.11*cos(a*1.716)))
      }
      coords.needsUpdate=true
      g.computeVertexNormals()
    })
  }
  for(const d of [-1,1])flag(d*4.12,6.937,-5.479,d>0?teal:red,d,1.04)
  flag(-6.34,18.79,-18.68,red,1,.892)

  const gestures:((p:number,t:number)=>void)[]=[]
  const hues=[teal,0x275877,0xf5ab46,0x5ca7a9,0xa44739,0x904769,0xc96b36,0x416573,0xe3d3b2,0x52a485]
  function person(x:number,z:number,leader=false){
    const base=leader?4.372:0
    const yaw=leader?-.056:Math.atan2(-x,-5-z)+.47*(rand()-.5)
    const scale=leader?1.147:.887+rand()*.227
    frame=pose(x,base,z,yaw).scale(new T.Vector3(scale,scale,scale))
    const torso=leader?0x29354a:pick(hues), skin=leader?0x9b5031:pick([0xb4764a,0xd58455,0xebac72,0x9e5436,0xf1c192])
    const trouser=leader?0x28213a:pick([0x475476,0x3e3542,0x6a4a39,0x344656])
    const hair=leader?0x2d2330:pick([0x562e20,0x372636,0xc98136,0x4c3232,0xd7b16b,0x783c28])
    const style=rand(), s=leader?.172:.113
    shade(0,.01,1.063,.662)
    for(const side of [-1,1]){
      const x=side*s
      round(ebony,x,.057,.042,.149,.124,.296,ball)
      beam(trouser,[x,.098,0],[side*.091,.853,0],.158,.183,true)
    }
    round(torso,0,1.117,0,.371,.594,.281,cone).m.multiply(pose(0,0,0,0,PI))
    round(torso,0,1.357,0,.47,.216,.263,ball)
    round(trouser,0,.849,0,.358,.237,.268,drum)
    round(cedar,0,.935,0,.383,.089,.294)
    if(leader){
      round(honey,0,.957,0,.393,.109,.308)
      round(gold,0,.95,.156,.114,.096,.061,bud)
      round(0x282238,0,.744,-.048,.529,.524,.338,cone)
      for(const d of [-1,1]){
        beam(gold,[d*.14,1.386,.095],[d*.039,1.069,.158],.041)
        round(brass,d*.213,1.386,0,.203,.133,.326,ball)
        for(let i=0;i<3;i++)round(gold,d*.087,1.216-i*.076,.149,.031,.031,.029,bud)
      }
    }else if(style<.26)round(torso,0,.548,0,.547,.677,.416,cone)
    round(skin,0,1.448,0,.124,.235,.133)
    round(leader?wine:pick([cream,gold,teal,wine]),0,1.432,0,.257,.081,.254,cone)
    round(skin,0,1.622,.01,.306,.351,.301,ball)
    round(hair,0,1.692,-.031,.334,.296,.324,ball)
    for(const d of [-1,1]){
      round(skin,d*.15,1.608,.01,.069,.094,.053,bud)
      round(black,d*.063,1.634,.147,.029,.035,.021,bud)
    }
    if(leader){
      for(let i=0;i<9;i++)round(hair,.136*sin(i*TAU/9),1.714+.039*sin(i*2.7),.125*cos(i*TAU/9),.164,.183,.16,bud)
      round(hair,0,1.507,.11,.217,.151,.093,bud)
    }else if(style<.26){
      round(hair,0,1.58,-.172,.191,.366,.15,ball)
      round(hair,0,1.734,-.148,.215,.252,.214,ball)
    }else if(style<.51){
      round(cream,0,1.762,0,.39,.148,.409,cone)
      round(0x243b52,0,1.702,0,.355,.046,.362)
    }else if(style<.68){
      round(honey,0,1.724,0,.572,.045,.569,pillar)
      round(0xc89152,0,1.808,0,.373,.192,.367,cone)
      round(cedar,0,1.762,0,.393,.061,.377)
    }else if(style<.86)round(torso,0,1.754,0,.363,.209,.361,ball)
    const root=frame.clone(),phase=TAU*rand()
    for(const d of [-1,1]){
      const sleeve=round(torso,0,0,0,.134,.33,.13)
      const fore=round(leader?torso:skin,0,0,0,.102,.314,.11)
      const fist=round(skin,0,0,0,.109,.148,.126,ball)
      const cuff=leader?round(gold,0,0,0,.116,.067,.117):null
      const shoulder=root.clone().multiply(pose(d*.214,1.345,.01))
      const lift=leader?d<0:rand()<.48
      const upper=new T.Matrix4(),lower=new T.Matrix4(),euler=new T.Euler()
      const rest=pose(0,-.157,0).scale(new T.Vector3(.134,.335,.134))
      const elbow=pose(0,-.311,0)
      const bone=pose(0,-.156,0).scale(new T.Vector3(.108,.32,.11))
      const wrist=pose(0,-.341,0).scale(new T.Vector3(.128,.156,.126))
      const band=pose(0,-.278,0).scale(new T.Vector3(.127,.069,.128))
      const swing=rand()*1.277+1
      gestures.push((progress,t)=>{
        const motion=sin(t*swing+phase+d)
        const rise=T.MathUtils.smoothstep(progress,leader?.29:.48,leader?.58:.76)
        const flex=lift?rise*(leader?1.263:1.381)+.154:.12
        upper.makeRotationFromEuler(euler.set(-flex-.086*motion,0,d*(.122+.085*motion+flex*.465),'YXZ')).premultiply(shoulder)
        sleeve.m.multiplyMatrices(upper,rest)
        lower.makeRotationFromEuler(euler.set(-.307-flex*.835-motion*.105,0,d*(.143+motion*.191),'XYZ')).premultiply(elbow).premultiply(upper)
        fore.m.multiplyMatrices(lower,bone)
        fist.m.multiplyMatrices(lower,wrist)
        if(cuff)cuff.m.multiplyMatrices(lower,band)
      })
    }
  }
  person(0,-4.26,true)
  for(const d of [-1,1]){
    for(let i=0;i<7;i++)for(let j=0;j<4;j++){
      const x=1.583+1.23*j+rand()*.428,a=-1.42+i*1.387+rand()*.403
      person(d*x,a)
    }
    for(let i=0;i<5;i++)person(d*(5.575+rand()*.787),-4.1-i*1.33)
  }
  frame=pose(0,0,0)
  const flags=new T.BufferGeometry()
  flags.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  flags.setAttribute('color',new T.Float32BufferAttribute(colors,3));flags.computeVertexNormals()
  group.add(new T.Mesh(flags,cloth))
  const refresh:(()=>void)[]=[]
  for(const [g,batch] of batches){
    const instances=new T.InstancedMesh(g,g===shadeGeo?ao:diffuse,batch.length)
    const color=new T.Color()
    const draw=()=>{
      for(let i=0;i<batch.length;i++)instances.setMatrixAt(i,batch[i].m)
      instances.instanceMatrix.needsUpdate=true
    }
    batch.forEach((it,i)=>instances.setColorAt(i,color.setHex(it.color)))
    draw();group.add(instances)
    if(g===drum||g===ball){
      instances.instanceMatrix.setUsage(T.DynamicDrawUsage)
      instances.frustumCulled=false
      refresh.push(draw)
    }
  }
  function update(progress:number,seconds:number){
    for(const fn of gestures)fn(progress,seconds)
    for(const fn of flaps)fn(seconds)
    for(const fn of refresh)fn()
  }
  update(0,0)
  return {group,update}
}
