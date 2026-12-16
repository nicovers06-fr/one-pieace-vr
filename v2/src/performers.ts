import * as T from 'three'

const {PI,sin,cos,sqrt,max,min}=Math, rad=PI/180
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const Q=()=>new T.Quaternion()
const turn=(x=0,y=0,z=0)=>Q().setFromEuler(new T.Euler(x*rad,y*rad,z*rad,'YXZ'))
const clamp=(x:number)=>max(0,min(1,x))
const phase=(p:number,a:number,b:number)=>clamp((p-a)/(b-a))
function blend(p:number,a:number,b:number){
  const u=phase(p,a,b);return u*u*(3-2*u)
}
const interval=(p:number,a:number,b:number,c:number,d:number)=>blend(p,a,b)-blend(p,c,d)
const bump=(p:number,a:number,b:number)=>sin(PI*phase(p,a,b))

// Angles from the arm at rest, measured forward around the sagittal plane,
// then sideways. Final fields control forearm roll and hand closure.
type Arm=[number,number,number,number,number,number]
type Reach={point:T.Vector3,pole:T.Vector3,palm?:number,release?:number}
type Pose={
  x:number,z:number,yaw:number, pitch?:number,roll?:number,tilt?:number,view?:number,
  lift?:number,lean?:number,turn?:number,dip?:number,sway?:number,stride?:number,travel?:number,
  seated?:boolean, left?:Arm,right?:Arm,stretch?:number,lGrip?:Reach,rGrip?:Reach,
  backflip?:number,spin?:number,food?:boolean, footRise?:number
}
const low:Arm=[-4,10,19,3,12,.46],ready:Arm=[-12,31,53,-9,24,.87], show:Arm=[12,46,80,25,61,.03],
  high:Arm=[147,30,166,21,83,.06], palm:Arm=[41,30,97,-2,76,.05],
  point:Arm=[74,10,93,0,45,.29],clasp:Arm=[7,12,134,-27,53,.8],
  salute:Arm=[77,64,160,1,77,.06], fist:Arm=[124,16,167,-5,39,1],
  plump:Arm=[-9,43,54,10,35,.48],hips:Arm=[-16,59,46,-46,35,.85]
function mix(a:Arm,b:Arm,t:number){return a.map((v,i)=>v+(b[i]-v)*t) as Arm}
function gesture(a:Arm,pitch=0,roll=0):Arm{
  return [a[0],a[1],a[2]+pitch,a[3]+roll,a[4],a[5]]
}

function joint(mesh:T.Group,name:string){
  const node=mesh.getObjectByName(name) as T.Bone
  if(!node)throw Error('Articulation absente '+name)
  const bind=node.getWorldPosition(V()), rotation=node.getWorldQuaternion(Q())
  const parentInv=node.parent!.getWorldQuaternion(Q()).invert()
  const origin=node.position.clone()
  return {node,bind,origin,rotate(delta:T.Quaternion,parentDelta?:T.Quaternion){
    node.quaternion.copy(parentInv)
    if(parentDelta)node.quaternion.multiply(Q().copy(parentDelta).invert())
    node.quaternion.multiply(delta).multiply(rotation)
  }}
}

// A continuous pull from elbow to wrist replaces the hard transition between
// the two existing weights. The unmodified, separate GLB stays in bind pose.
function elasticSleeve(root:T.Group,elbow:T.Bone,hand:T.Bone){
  const a=elbow.getWorldPosition(V()),v=hand.getWorldPosition(V()).sub(a),len=v.length()
  v.normalize()
  root.traverse(obj=>{
    if(!(obj instanceof T.SkinnedMesh))return
    const fore=obj.skeleton.bones.indexOf(elbow),wrist=obj.skeleton.bones.indexOf(hand)
    if(fore<0||wrist<0)return
    obj.geometry=obj.geometry.clone()
    const {position,skinWeight,skinIndex}=obj.geometry.attributes
    for(let i=0;i<position.count;i++){
      const u=V().fromBufferAttribute(position,i).sub(a).dot(v)/len
      if(u<=0)continue
      const ws=[0,1,2,3].map(j=>({j:skinIndex.getComponent(i,j),w:skinWeight.getComponent(i,j)}))
      const weight=ws.filter(w=>w.j===fore||w.j===wrist).reduce((s,w)=>s+w.w,0)
      if(weight<.003)continue
      const rest=ws.filter(w=>w.j!==fore&&w.j!==wrist&&w.w>0).sort((a,b)=>b.w-a.w).slice(0,2)
      const pull=clamp(u/.92)
      const list=[{j:fore,w:weight*(1-pull)},{j:wrist,w:weight*pull},...rest]
      const sum=list.reduce((s,w)=>s+w.w,0)
      for(let j=0;j<4;j++){
        skinIndex.setComponent(i,j,list[j]?.j??0)
        skinWeight.setComponent(i,j,(list[j]?.w??0)/sum)
      }
    }
    skinIndex.needsUpdate=skinWeight.needsUpdate=true
  })
}

function chain(a:T.Vector3,b:T.Vector3,c:T.Vector3){
  const u=b.clone().sub(a),v=c.clone().sub(b),l=u.length(),m=v.length()
  u.normalize();v.normalize()
  function angles(upper:T.Vector3,lower:T.Vector3) {
    const qa=Q().setFromUnitVectors(u,upper)
    const qb=Q().setFromUnitVectors(v.clone().applyQuaternion(qa),lower).multiply(qa)
    return {qa,qb}
  }
  function solve(from:T.Vector3,target:T.Vector3,bend:T.Vector3,extra=0) {
    const reach=m+extra
    const dir=target.clone().sub(from)
    const d=min(l+reach-1e-5,max(Math.abs(l-reach)+1e-5,dir.length()))
    dir.normalize()
    const along=(l*l-reach*reach+d*d)/(2*d)
    const pole=bend.clone().addScaledVector(dir,-bend.dot(dir)).normalize()
    const knee=dir.clone().multiplyScalar(along).addScaledVector(pole,sqrt(max(0,l*l-along*along)))
    return angles(knee.clone().normalize(),dir.multiplyScalar(d).sub(knee).normalize())
  }
  return {solve,angles,l,m}
}

function buildArm(model:T.Group,side:'Left'|'Right',scale:number,elastic:boolean){
  const s=side==='Left'?1:-1
  const shoulder=joint(model,side+'UpperArm'),elbow=joint(model,side+'LowerArm'),hand=joint(model,side+'Hand')
  const bones=chain(shoulder.bind,elbow.bind,hand.bind)
  if(elastic&&s<0)elasticSleeve(model,elbow.node,hand.node)
  const fingers:{bone:T.Bone,rest:T.Quaternion,bend:number}[]=[]
  hand.node.traverse(o=>{
    if(o instanceof T.Bone&&/Proximal|Intermediate|Distal$/.test(o.name))fingers.push({bone:o,rest:o.quaternion.clone(),bend:o.name.includes('Thumb')?.45:1.04})
  })
  const axis=hand.origin.clone().normalize()
  function dir(e:number,b:number){
    return V(s*sin(b*rad),-cos(e*rad)*cos(b*rad),sin(e*rad)*cos(b*rad))
  }
  return (pose:Arm,parent:T.Quaternion,start:T.Vector3,t:number,ext:number,reach?:Reach)=>{
    const swing=1.96*sin(2.27*t+s)
    const a=dir(pose[0]+swing,pose[1]),b=dir(pose[2]+swing,pose[3])
    const {qa,qb}=reach?bones.solve(start,reach.point.clone().divideScalar(scale),reach.pole,(reach.palm??0)/scale):bones.angles(a,b)
    if(reach?.release){
      const free=bones.angles(a,b)
      qa.slerp(free.qa,reach.release);qb.slerp(free.qb,reach.release)
    }
    const wrist=hand.bind.clone().sub(elbow.bind).normalize().applyQuaternion(qb)
    qb.premultiply(Q().setFromAxisAngle(wrist,pose[4]*s*rad))
    shoulder.rotate(qa,parent);elbow.rotate(qb,qa)
    hand.node.position.copy(hand.origin).addScaledVector(axis,ext/scale)
    hand.rotate(qb,qb)
    for(const f of fingers)f.bone.quaternion.copy(f.rest).multiply(Q().setFromAxisAngle(V(1,0,0),pose[5]*f.bend))
    return start.clone().add(elbow.bind.clone().sub(shoulder.bind).applyQuaternion(qa)).addScaledVector(wrist,bones.m+ext/scale).multiplyScalar(scale)
  }
}

function softShadow(){
  const data=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++){
    const d=((i%64-31.5)**2+(Math.floor(i/64)-31.5)**2)/1024
    data.set([255,255,255,Math.round(255*max(0,1-d)**2.4)],4*i)
  }
  const map=new T.DataTexture(data,64,64);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
  return map
}
function propMesh(g:T.BufferGeometry,col:number){
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:col,roughness:.79}))
  m.castShadow=true;return m
}
function snack(){
  const p=new T.Group()
  p.add(propMesh(new T.CylinderGeometry(.025,.025,.40,12),0xffedc4))
  for(const s of [-1,1])for(const x of [-1,1]){
    const end=propMesh(new T.SphereGeometry(.033,9,7),0xffedc4);end.position.set(.02*x,s*.18,0);p.add(end)
  }
  const meat=propMesh(new T.SphereGeometry(.098,18,14),0xa54620)
  meat.position.y=.056;meat.scale.y=.94;p.add(meat)
  for(let i=0;i<3;i++){
    const ring=propMesh(new T.TorusGeometry(i===1?.097:.084,.005,6,22),0xf3a04d)
    ring.rotation.x=PI/2;ring.position.y=.056+(i-1)*.05;p.add(ring)
  }
  return p
}
function broom(){
  const p=new T.Group()
  const stick=propMesh(new T.CylinderGeometry(.018,.021,.884,10),0xc47a35)
  stick.position.y=.442; p.add(stick)
  const brass=propMesh(new T.CylinderGeometry(.028,.07,.111,10),0xe39e40)
  brass.position.y=.077;p.add(brass)
  const rag=new T.Group()
  const cloth=new T.MeshStandardMaterial({color:0xb8d8db})
  const strand=new T.CapsuleGeometry(.024,.135,3,7)
  for(let i=0;i<17;i++){
    const m=new T.Mesh(strand,cloth)
    const a=i*2.399
    m.position.set(cos(a)*.075,.031,sin(a)*.075)
    m.rotation.set(.13*sin(a),-a,PI/2)
    rag.add(m)
  }
  return {stick:p,rag}
}

function actor(model:T.Group,height:number,map:T.Texture,elastic=false){
  model.updateMatrixWorld(true)
  const factor=height/new T.Box3().setFromObject(model,true).max.y
  const torso=['Spine','Chest','UpperChest','Neck','Head'].map(name=>joint(model,name))
  const hips=joint(model,'Hips')
  const shadow=new T.Mesh(new T.PlaneGeometry(height*.69,height*.44),new T.MeshBasicMaterial({map,color:0x321620,depthWrite:false,transparent:true}))
  shadow.rotation.x=-PI/2
  const root=new T.Group(),body=new T.Group()
  const limbs=(['Left','Right'] as const).map((side,i)=>{
    const thigh=joint(model,side+'UpperLeg'),calf=joint(model,side+'LowerLeg'),ankle=joint(model,side+'Foot')
    return {thigh,calf,ankle,knee:chain(thigh.bind,calf.bind,ankle.bind),arm:buildArm(model,side,factor,elastic),shoulder:joint(model,side+'UpperArm'),s:i===0?1:-1}
  })
  model.traverse(o=>{if(o instanceof T.SkinnedMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false}})
  model.scale.setScalar(factor)
  root.add(body,shadow);body.add(model)
  const food=elastic?snack():null
  if(food)body.add(food)
  function act(p:Pose,t:number){
    root.visible=true
    root.position.set(p.x,0,p.z)
    root.rotation.y=p.yaw*rad
    const rise=p.lift??0
    body.position.set(0,.01+rise,0)
    body.rotation.set((p.backflip??0)*rad,(p.spin??0)*rad,0)
    shadow.position.set(0,.006,.02);shadow.material.opacity=p.seated?0:.61*Math.exp(-3.6*rise)
    const weight=(p.sway??0)+.009*sin(t*1.52)
    const dip=(p.dip??.02)+.005*cos(t*2.27)
    const delta=V(weight,-dip,0).divideScalar(factor)
    if(p.seated)delta.y=(.485-limbs[0].thigh.bind.y*factor)/factor
    hips.node.position.copy(hips.origin).add(delta)
    const bend=(p.lean??0)+sin(t*2.27), twist=p.turn??0, roll=p.roll??0
    const q0=turn(bend*.48,twist*.42,roll*.52)
    const q1=turn(bend*.83,twist*.82,roll*.82)
    const q2=turn(bend,twist,roll)
    const q3=turn(bend*.72+(p.pitch??0)*.62,twist*.84+(p.view??0)*.62,roll*.83+(p.tilt??0)*.55)
    const q4=turn(bend*.52+(p.pitch??0)+sin(3.2*t),twist*.73+(p.view??0)+sin(1.7*t),roll*.57+(p.tilt??0))
    const [sp,ch,up,neck,head]=torso
    sp.rotate(q0);ch.rotate(q1,q0);up.rotate(q2,q1);neck.rotate(q3,q2);head.rotate(q4,q3)
    const center=sp.bind.clone().add(delta)
      .add(ch.bind.clone().sub(sp.bind).applyQuaternion(q0))
      .add(up.bind.clone().sub(ch.bind).applyQuaternion(q1))
    for(const {thigh,calf,ankle,knee,arm,shoulder,s} of limbs){
      const offset=ankle.bind.clone()
      const start=thigh.bind.clone().add(delta)
      if(p.seated){
        offset.x+=s*.019
        offset.z=start.z+knee.l-.036
        offset.y=max(ankle.bind.y,start.y-knee.m)+.012*sin(t*2+s)
      }else{
        const tick=(p.stride??0)*PI+(s===1?0:PI), amplitude=p.travel??0
        offset.z+=(amplitude*cos(tick)+.034*s-(p.footRise??0)*(s===1?.51:.16))/factor
        offset.y+=(.69*amplitude*max(0,sin(tick))+(p.footRise??0)*(s===1?1:.38))/factor
        offset.x+=s*.012
      }
      const {qa,qb}=knee.solve(start,offset,V(s*.23,0,1))
      thigh.rotate(qa);calf.rotate(qb,qa);ankle.rotate(turn(.9+(p.footRise??0)*49),qb)
      const fore=arm((s===1?p.left:p.right)??low,q2,center.clone().add(shoulder.bind.clone().sub(up.bind).applyQuaternion(q2)),t,s<0?(p.stretch??0):0,s===1?p.lGrip:p.rGrip)
      if(food&&s===-1){
        food.visible=!!p.food
        food.position.copy(fore).add(V(.044,.067,.042))
        food.rotation.set(.22,.2,-.93)
      }
    }
  }
  return {root,act}
}

export function createPerformers(models:Record<string,T.Group>){
  const group=new T.Group()
  group.name='Les trois voyageurs'
  const map=softShadow(), L=actor(models.luffy,1.74,map,true),K=actor(models.koby,1.45,map),A=actor(models['alvida-v3'],2.42,map)
  const mop=broom()
  group.add(L.root,K.root,A.root,mop.stick,mop.rag)
  // All staging is expressed in closed form. Nothing accumulates between cuts:
  // playing backwards and jumping to a single frame give the same pose.
  function update(shot:string,progress:number,seconds:number) {
    const p=clamp(progress),t=seconds
    const ease=(a:number,b:number)=>blend(p,a,b)
    const pulse=(a:number,b:number,c:number,d:number)=>interval(p,a,b,c,d)
    const arc=(a:number,b:number)=>bump(p,a,b)
    L.root.visible=K.root.visible=A.root.visible=mop.stick.visible=mop.rag.visible=false
    const beat=cos(t*3.1)
    if(shot==='cover'){
      L.act({x:0,z:0,yaw:-19,view:5,tilt:-4,lean:3,turn:-4,dip:.023,
        left:hips,right:gesture(salute,1+2*beat,-4)},t)
      K.act({x:.86,z:-.64,yaw:-18,view:-13,pitch:-7,tilt:6,
        left:low,right:ready,dip:.024},t+1.5)
      return
    }
    if(shot==='watch'){
      const alert=ease(.41,.5),gaze=ease(.56,.72),worry=ease(.75,.89)
      const scrub=sin(t*3.6)*(1-alert)
      const base=V(.103+.29*scrub-.175*alert,.02,.393+.021*scrub-.083*alert)
      const aim=V(-.187-.23*scrub+.1*alert,.98,-.065-.048*alert).normalize()
      mop.stick.visible=mop.rag.visible=true
      mop.stick.position.copy(base);mop.rag.position.copy(base)
      mop.stick.quaternion.setFromUnitVectors(V(0,1,0),aim)
      const left=base.clone().addScaledVector(aim,.58+.071*alert).add(V(.02,-.01,-.014))
      const right=base.clone().addScaledVector(aim,.736+.061*alert).add(V(-.018,-.015,-.014))
      const wave=blend(p,.71,.83)
      const bz=1-alert
      K.act({x:0,z:0,yaw:0,turn:9*scrub+19*gaze,view:10*scrub+35*gaze-72*worry,
        tilt:6*scrub+9*alert,pitch:20*bz-15*alert,lean:12*bz+3*scrub-10*arc(.42,.55),
        sway:.101*scrub,dip:.086*bz+.027+.065*arc(.51,.64),left:gesture(mix([28,13,64,-11,32,.89],salute,wave),-8,8*sin(5*t)),right:ready,
        rGrip:{point:right,pole:V(-1,-1,.1),palm:.069},lGrip:{point:left,pole:V(1,-1,.1),palm:.069,release:ease(.665,.764)}},t)
      return
    }
    if(shot==='raid'){
      const step=ease(0,.41),order=pulse(.31,.43,.66,.79),scorn=ease(.77,.94)
      const flag=arc(.60,.78)
      A.act({x:.12,z:-.91+step*.96,yaw:14-53*scorn,pitch:-9+12*scorn+4*beat,view:18-34*step-16*scorn,lean:5*step-5*flag,
        turn:-13*order,roll:2*sin(PI*step*4),dip:.038+.026*Math.abs(sin(PI*step*4)),
        travel:.136*arc(0,.41),stride:step*4,
        left:mix(plump,hips,step),right:mix(hips,gesture([103,46,99,25,66,.08],beat*3),order)},t)
      K.act({x:-1.85-.15*scorn,z:-.65+.37*step,yaw:41,view:28-67*order,pitch:-28+16*order+12*flag,
        left:mix(ready,clasp,order),right:mix(low,clasp,scorn),tilt:10*scorn,lean:-9*scorn,dip:.032+.045*flag},t+1.6)
      return
    }
    if(shot==='barrel'){
      const peer=pulse(.06,.31,.405,.46),jump=phase(p,.42,.50),air=4*jump*(1-jump)
      const recoil=ease(.414,.45),startled=pulse(.414,.45,.51,.63),talk=ease(.7,.82)
      const hop=phase(p,.439,.51)
      K.act({x:-1.61-.286*recoil,z:-.14-.21*recoil,yaw:48,view:20+8*peer,pitch:14*peer-31*startled-13*recoil,
        tilt:7*peer-13*startled,lean:22*peer-13*startled,sway:.08*peer-.06*startled,lift:.144*4*hop*(1-hop),footRise:.073*startled,
        left:mix(mix(low,point,peer),high,startled),right:mix(mix(ready,clasp,recoil),palm,startled),dip:.025+.063*arc(.51,.58)},t)
      if(p>=.42){
        const open=pulse(.42,.438,.469,.511),stretch=pulse(.506,.57,.642,.70),land=arc(.495,.546),yawn=arc(.554,.66)
        L.act({x:0,z:0,yaw:-36*talk,view:-28*talk+19*arc(.691,.741),pitch:-18*air+19*land-24*yawn+8*talk,
          tilt:5*talk,lean:-7*yawn+14*land,dip:.028+.13*land,lift:.57*air-.55*(1-ease(.42,.432)),footRise:.19*air,
          left:mix(mix(low,high,open),[149,37,158,29,78,.75],stretch),
          right:mix(mix(mix(ready,salute,talk),high,open),[146,29,161,26,78,.77],stretch)},t+.23)
      }
      return
    }
    if(shot==='meal'){
      const chew=sin(2*PI*p*4.5),speak=ease(.64,.74),eat=(.5+.5*chew)*(1-speak)
      const share=pulse(.64,.73,.85,.96), react=arc(.33,.51)
      const bite=V(-.209+.047*eat,1.019+.21*eat,.334-.103*eat)
      L.act({x:-.9,z:0,yaw:14+27*speak,view:11*speak,pitch:14+7*eat-15*speak+3*beat,
        tilt:4*chew,lean:6+9*eat,sway:.016*chew,dip:.037+.024*eat,
        left:mix([25,15,61,-15,21,.34],show,share),right:ready,food:true,
        rGrip:{point:bite,pole:V(-1,-1,.08)}},t)
      const tell=arc(.088,.301)+.86*arc(.411,.631)
      K.act({x:1.1,z:.03,yaw:-37,view:-18-6*react,pitch:-9+5*beat*(1-speak),tilt:-6*react+7*share,
        turn:-11*tell,lean:-7*react+4*share,left:mix(ready,palm,tell),right:mix(mix(clasp,show,react),gesture(palm,beat*9),tell)},t+.43)
      return
    }
    if(shot==='dream'){
      const listen=arc(.055,.269), uplift=pulse(.31,.42,.55,.69),reply=pulse(.67,.75,.91,1)
      L.act({x:-.9,z:0,yaw:43-24*uplift,view:19-35*uplift,lean:7*listen-6*uplift,
        turn:-12*uplift,pitch:7*listen-24*uplift,tilt:4*reply,roll:-6*uplift,
        left:mix(ready,show,listen),right:mix(mix(low,clasp,reply),fist,uplift),dip:.031+.049*arc(.305,.4)},t)
      K.act({x:1.1,z:0,yaw:-43,view:-18,tilt:-7*listen+12*uplift,pitch:-9-11*uplift+5*beat*reply,
        lean:-6*uplift+6*reply,turn:9*listen,left:mix(ready,clasp,reply),right:mix(mix(low,gesture(palm,6*beat),listen),ready,reply)},t+.85)
      return
    }
    if(shot==='challenge'){
      const step=ease(.09,.48),brave=pulse(.43,.58,.84,.96),fear=1-step,anger=ease(.7,.88)
      const waver=sin(PI*p*28)*fear
      L.act({x:-1.83,z:-.19,yaw:56,view:14+6*step,pitch:11*step-19*anger,lean:4*step,left:mix(low,ready,anger),right:ready},t)
      K.act({x:-.88+.805*step,z:-.47+.72*step,yaw:45+8*step,view:9+18*brave,pitch:18*fear-23*step,
        lean:-4*fear+9*brave,tilt:6*fear+1.6*waver,roll:3*waver,
        stride:4*step,travel:.119*arc(.09,.48),dip:.063-.035*step+.021*Math.abs(sin(step*PI*4)),
        left:mix(clasp,ready,step),right:mix(clasp,gesture([49,25,84,11,45,1],4*beat),brave)},t+1)
      A.act({x:1.87,z:-.22,yaw:-44,view:-19,pitch:14+2*beat,lean:11*anger,roll:3*anger,turn:-7*anger,
        left:hips,right:mix(plump,[49,26,141,10,37,1],anger)},t+.67)
      return
    }
    if(shot==='rebound'){
      const step=ease(.07,.31),retreat=ease(.18,.39),surprise=arc(.431,.709)
      const hit=arc(.383,.51),back=arc(.488,.65),stretch=pulse(.519,.57,.63,.723)
      K.act({x:-.99-1.42*retreat,z:-.01-.49*retreat,yaw:52,view:19,pitch:-12-19*surprise,lean:-10*surprise,
        travel:.11*arc(.18,.39),stride:-6*retreat,dip:.05+.122*retreat,tilt:8*surprise,left:clasp,right:mix(ready,palm,surprise)},t)
      L.act({x:-1.71+1.108*step-.17*back,z:.19,yaw:48,view:14,pitch:-13-24*hit+7*back,
        roll:12*hit-9*back,lean:-23*hit+13*back,turn:-14*hit,sway:-.102*hit+.08*back,
        stride:5*step,travel:.126*arc(.07,.31),dip:.026+.114*hit,
        left:mix(low,show,hit),right:mix(ready,point,stretch),stretch:.89*stretch},t+.6)
      A.act({x:1.72-.33*hit+.21*back,z:-.07,yaw:-52,view:-17,pitch:13-17*back,lean:13*hit-13*back,roll:5*hit,
        right:mix(hips,[65,25,91,16,30,.9],hit),left:mix(plump,show,back),lift:.077*back},t+.16)
      return
    }
    if(shot==='launch'){
      const coil=pulse(.056,.319,.392,.507),strike=pulse(.359,.50,.61,.774),end=ease(.767,.902)
      const f=phase(p,.53,.954),fall=4*f*(1-f)
      const power=pulse(.471,.53,.568,.718),impact=pulse(.512,.554,.674,.78)
      L.act({x:-1.52-.21*coil+.26*strike,z:0,yaw:56+35*strike-14*coil-32*end,view:16-15*strike,
        pitch:-8-19*arc(.53,.829),turn:-13*coil+9*strike,lean:-11*coil+8*strike,
        roll:7*coil-3*strike,dip:.04+.123*coil+.075*arc(.68,.797),sway:.077*strike,
        left:mix(mix(ready,point,coil),[-17,21,30,-15,34,1],strike),
        right:mix(mix(mix(ready,[-56,40,-92,21,51,1],coil),[95,1,101,0,53,1],strike),gesture(salute,1,9*beat),end),
        stretch:1.885*power},t+.8)
      K.act({x:-2.45,z:-.57,yaw:54,view:15,pitch:-8-31*fall,tilt:8*coil,lean:-11*strike,dip:.11-.084*end,
        left:mix(ready,show,strike),right:mix(clasp,high,arc(.49,.8))},t)
      if(p<.955)A.act({x:1.6+7.61*f,z:-.28-5*f,yaw:-52,pitch:17-34*impact,lean:3-11*impact,
        roll:-11*impact,left:mix(hips,high,impact),right:mix(plump,show,impact),
        lift:4.78*fall+1.47*f,spin:-391*f,backflip:-145*f,footRise:.161*fall},t+1.36)
      return
    }
    if(shot==='boat'){
      const goodbye=pulse(.07,.165,.387,.52),ask=pulse(.444,.517,.674,.73),look=ease(.69,.85)
      const wave=sin(p*PI*28)
      L.act({x:-.59,z:0,yaw:8,view:31*ask-22*look,pitch:-8+8*ask-9*look,roll:2*sin(1.38*t),
        lean:6*ask-3*look,seated:true,left:[13,11,64,-6,26,.38],right:mix(mix([8,12,65,-7,22,.31],gesture(salute,4,22*wave),goodbye),[89,18,102,18,69,.15],look)},t)
      K.act({x:.59,z:0,yaw:-9,view:-31*ask-18*look,pitch:4*beat-8*look,tilt:7*goodbye,
        seated:true,roll:2*sin(1.38*t),left:mix([7,13,65,2,37,.29],gesture(salute,6,-14*wave),goodbye),
        right:mix([6,19,68,-7,21,.32],clasp,ask)},t+.89)
    }
  }
  update('',0,0)
  return {group,update}
}
