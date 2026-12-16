import * as T from 'three'

const {PI,sin,cos,atan2,hypot}=Math
const black=0x251d30, gold=0xfabd40, ivory=0xffefcb, leather=0x683424
const rise=T.MathUtils.smoothstep
const roster=[
  // x, z, height scale, build, headscarf, shirt, trousers, skin, hair
  [-2.65,-3.15,1.02,1.15,0xc4323e,0x337c90,0x293449,0xb96945,0x422335],
  [-3.24,-2.22,.95,.93,0x147f86,0xb44334,0x483544,0xf5b880,0x743d24],
  [-5.11,-3.98,1.14,1.38,0xe29225,0x87283b,0x30374c,0x8c4a31,0x301e32],
  [-5.47,-2.64,.99,1,0x7d3881,0x366687,0x594335,0xd78a56,0xdd8b32],
  [ 2.67,-3.64,1.10,1.05,0xdc7823,0x37436b,0x543146,0xe8a369,0x4c2634],
  [ 3.24,-2.22,.95,1.28,0xb72d30,0x2d9384,0x313554,0xbb6d3e,0x302235],
  [ 5.11,-3.95,.99,.96,0x276988,0xc34139,0x413544,0xeab172,0xa14827],
  [ 5.57,-2.7,1.11,1.15,0x328577,0x643864,0x4c3a41,0x874129,0x2f1e2c],
]

/** Articulated extras. The detached skeletons drive shared instanced meshes. */
export function createCrew(){
  const group=new T.Group()
  group.name='Les marins'
  const rigs=new T.Group()
  const solids=new Map<T.BufferGeometry,{bone:T.Object3D,color:number}[]>()
  const box=new T.BoxGeometry()
  const drum=new T.CylinderGeometry(.5,.5,1,9)
  const orb=new T.SphereGeometry(.5,8,6)
  const bead=new T.SphereGeometry(.5,6,4)
  const ring=new T.TorusGeometry(.416,.084,5,12)
  const taper=new T.CylinderGeometry(.5,.36,1,8)
  const mat=new T.MeshLambertMaterial()
  function joint(parent:T.Object3D,x:number,y:number,z:number){
    const bone=new T.Object3D()
    parent.add(bone);bone.position.set(x,y,z)
    return bone
  }
  function part(parent:T.Object3D,g:T.BufferGeometry,color:number,x:number,y:number,z:number,w:number,h=w,d=w,roll=0){
    const bone=joint(parent,x,y,z)
    bone.scale.set(w,h,d);bone.rotation.z=roll
    if(!solids.has(g))solids.set(g,[])
    solids.get(g)!.push({bone,color})
    return bone
  }
  // Contact patches keep the extras grounded even when the set has no shadow map.
  const patch=new T.CircleGeometry(.5,14).rotateX(-PI/2)
  const shade=new T.MeshBasicMaterial({color:0x471e27,transparent:true,opacity:.22,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  const react=roster.map(([x,z,height,build,scarf,shirt,pants,skin,hair],id)=>{
    const anchor=joint(rigs,x,0,z)
    anchor.rotation.y=atan2(-x,-z+.6)
    anchor.scale.setScalar(height)
    part(anchor,patch,0xffffff,0,.013,.028,.79*build,1,.43)
    const body=joint(anchor,0,0,0)
    const hips=joint(body,0,.863,0)
    const neck=joint(hips,0,.607,.01)
    const head=joint(neck,0,.153,.022)
    const phase=id*2.39
    const flip=id%2?1:-1
    const stance=.162*build
    const belt=.458*build
    const depth=.33*Math.sqrt(build)
    for(const s of [-1,1]){
      const leg=joint(body,s*stance,.084,0)
      leg.rotation.z=s*.094
      part(leg,orb,0x462331,0,.012,.056,.211,.174,.391)
      part(leg,box,black,0,-.057,.039,.192,.054,.331)
      part(leg,taper,leather,0,.135,0,.196,.222,.229)
      part(leg,drum,0x93492b,0,.244,0,.212,.077,.249)
      part(leg,taper,pants,0,.475,0,.219,.51,.245)
      part(leg,orb,pants,0,.42,0,.23,.369,.248)
    }
    part(hips,orb,pants,0,-.055,0,belt,.291,depth)
    // Each stripe follows the taper from waist to shoulders.
    for(let i=0;i<6;i++){
      const radius=.392+.018*i
      part(hips,drum,i%2?shirt:ivory,0,.086+i*.076,0,radius*build,.079,(radius-.064)*Math.sqrt(build))
    }
    part(hips,orb,shirt,0,.465,0,.548*build,.246,depth*1.234)
    part(hips,drum,scarf,0,.046,0,belt+.016,.15,depth+.045)
    part(hips,drum,leather,0,.046,0,belt+.027,.092,depth+.063)
    part(hips,box,gold,0,.046,depth/2+.033,.134,.106,.031)
    part(hips,box,leather,0,.046,depth/2+.052,.09,.063,.021)
    part(hips,box,scarf,flip*belt*.44,-.086,.118,.123,.305,.041,flip*.197)
    part(hips,orb,skin,0,.552,.047,.259,.092,.218)
    part(hips,drum,skin,0,.59,0,.178,.211,.174)
    // Distinct beards, sideburns, fringe, scarves and hoops.
    const beard=[0,2,3,5,7].includes(id)
    const faceWidth=.348+(.03*(build-1))
    part(head,orb,skin,0,0,0,faceWidth,.409,.353)
    part(head,orb,hair,0,.026,-.058,.384,.415,.369)
    part(head,orb,skin,0,-.049,.021,.34,.291,.352)
    if(beard){
      part(head,orb,hair,0,-.105,.026,.356,.261+(.05*(id%3)),.361)
      part(head,orb,skin,0,-.073,.099,.302,.173,.231)
    }
    part(head,bead,skin,0,-.026,.196,.076,.073,.087)
    const jaw=part(head,orb,0x551d32,0,-.101,.209,.132,.066,.027)
    const teeth=part(head,bead,ivory,0,-.089,.224,.108,.023,.012)
    const brows:T.Object3D[]=[]
    for(const s of [-1,1]){
      part(head,orb,skin,s*.175,-.022,0,.079,.114,.072)
      if(s===flip||id===2)part(head,ring,gold,s*.194,-.087,.018,.069,.083,.061)
      part(head,bead,hair,s*.141,.039,.064,.071,.172,.103,s*.058)
      part(head,orb,0xfffcf4,s*.066,.017,.163,.085,.081,.033)
      part(head,bead,black,s*.061,.015,.182,.029,.048,.015)
      brows.push(part(head,box,hair,s*.065,.069,.165,.108,.027,.017,s*.21))
      if(id===1||id===4)part(head,orb,hair,s*.057,-.062,.211,.142,.046,.039,-s*.245)
      if(id%3===0)for(let i=0;i<4;i++)part(head,orb,hair,s*(.168+.026*sin(i)),.076-i*.054,-.082,.094,.146,.119)
    }
    part(head,orb,scarf,0,.137,-.042,.403,.266,.408)
    part(head,drum,scarf,0,.115,-.004,.409,.087,.401,.045*flip)
    part(head,drum,id%3===0?gold:ivory,0,.128,-.004,.415,.022,.407,.045*flip)
    part(head,orb,scarf,flip*.164,.079,-.149,.149,.124,.16)
    for(const s of [-1,1]){
      part(head,taper,scarf,flip*(.212+.041*s),-.015,-.165,.093,.239,.047,flip*(.302+.376*s))
    }
    if(id===2||id===6)part(head,orb,hair,0,.117,-.199,.178,.202,.191)
    const arms=[-1,1].map(s=>{
      const shoulder=joint(hips,s*.242*build,.463,.009)
      const elbow=joint(shoulder,0,-.326,0)
      const wrist=joint(elbow,0,-.302,0)
      const wide=.162*Math.sqrt(build)
      part(shoulder,orb,shirt,0,-.057,0,wide+.055,.244,wide+.054)
      part(shoulder,drum,ivory,0,-.125,0,wide+.044,.043,wide+.04)
      part(shoulder,taper,skin,0,-.203,0,wide,.262,wide)
      part(elbow,orb,skin,0,0,0,.132,.129,.135)
      part(elbow,taper,skin,0,-.132,0,wide+.001,.27,wide)
      part(elbow,drum,leather,0,-.228,0,.138,.071,.141)
      part(elbow,drum,gold,0,-.254,0,.142,.019,.146)
      part(wrist,orb,skin,0,-.029,0,.142,.18,.129)
      part(wrist,bead,skin,-s*.061,-.018,.034,.062,.105,.06,-s*.269)
      return {s,shoulder,elbow,wrist}
    })
    return (shot:string,p:number,t:number)=>{
      const cheering=shot==='raid',booing=shot==='challenge',launch=shot==='launch'
      const rush=sin(t*(4.41+.153*id)+phase)
      const breath=cos(2.241*t+phase)
      const delay=(id%4)*.014
      const recoil=shot==='rebound'?rise(p,.365+delay,.477+delay)-.47*rise(p,.69,.952):0
      const gasp=launch?rise(p,.477+delay,.595+delay):0
      const flight=launch?T.MathUtils.clamp((p-.53)/.424,0,1):0
      const startle=recoil+gasp
      const targetX=launch?1.6+7.61*flight:booing?-.65:0
      const targetZ=launch?-.28-5*flight:0
      const targetY=launch?1.65+19.12*flight*(1-flight)+1.47*flight:1.55
      // The last row is directly beneath the arc. Ease yaw when looking overhead.
      const look=atan2(targetX-x,targetZ-z+1.47*sin(PI*flight))-anchor.rotation.y
      const yaw=T.MathUtils.clamp(look,-1.62,1.62)
      const altitude=atan2(targetY-height*1.63,hypot(targetX-x,targetZ-z))
      const jump=cheering?.083*Math.max(0,rush)**2:recoil*.128*(1-recoil)
      body.position.y=jump
      hips.rotation.set((booing?.159:.019)-.248*startle+.036*rush,.33*yaw,.04*breath)
      neck.rotation.set(Math.max(-.82,-altitude-hips.rotation.x)+.051*rush,.648*yaw+.045*breath,.061*breath,'YXZ')
      jaw.scale.set(.122-.041*startle,.039+.031*(1+rush)+.056*startle,.034)
      teeth.scale.y=.022*(1-startle)+.0001
      brows.forEach((b,i)=>{
        b.position.y=.069+.032*startle
        b.rotation.z=(i*2-1)*((booing?.351:.13)-.43*startle)
      })
      for(const {s,shoulder,elbow,wrist} of arms){
        const beat=sin(t*(4.41+.153*id)+phase+s*.531)
        const lead=s===flip||id%3===0
        let lift=.134+.064*beat,flex=.41,spread=.185
        if(cheering){
          lift=(lead?1.807:.43)+.439*beat
          flex=lead?.946:.719+.375*rush
          spread=.503+.17*breath
        }else if(booing){
          lift=lead?1.038+.331*beat:.174
          flex=lead?.62+.332*rush:1.042
          spread=.337+.064*breath
        }else{
          lift+=startle*((launch?1.388:.757)+.193*beat)
          flex+=startle*((launch?.995:1.494)+.104*breath)
          spread+=startle*(launch?.71:.284)
        }
        shoulder.rotation.set(-lift,0,s*spread,'YXZ')
        elbow.rotation.set(-flex,0,-s*.076)
        wrist.rotation.z=s*.124*beat
      }
    }
  })
  const copy=Array.from(solids,([geometry,items])=>{
    const mesh=new T.InstancedMesh(geometry,geometry===patch?shade:mat,items.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    const color=new T.Color()
    items.forEach((item,i)=>mesh.setColorAt(i,color.setHex(item.color)))
    group.add(mesh)
    return ()=>{
      for(let i=0;i<items.length;i++)mesh.setMatrixAt(i,items[i].bone.matrixWorld)
      mesh.instanceMatrix.needsUpdate=true
    }
  })
  function update(shot:string,progress:number,seconds:number){
    group.visible=['raid','challenge','rebound','launch'].includes(shot)
    if(!group.visible)return
    for(const move of react)move(shot,progress,seconds)
    rigs.updateMatrixWorld(true)
    for(const sync of copy)sync()
  }
  group.visible=false
  return {group,update}
}
