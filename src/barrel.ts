import * as T from 'three'
import {Shop, pi, tau, V, dark, oak, walnut, teak, gold, iron, seeded, contactShadow} from './joinery'

const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const roll=(t:number)=>Math.sin(clamp(t)*pi)
const {sin,cos}=Math
export function createBarrel(){
  const group=new T.Group(), body=new T.Group(),r=seeded(4096)
  group.name='Le tonneau';group.add(body)
  const ticks:((t:number)=>void)[]=[]
  const shadowShop=new Shop()
  const ao=contactShadow(shadowShop,0,0,1.64,1.47,.009)
  group.add(shadowShop.root)
  // Use individual oak staves hinged outwards. Analytic trajectories make a seek reversible.
  const count=16
  for(let i=0;i<count;i++){
    const s=new Shop(),a=(i+.5)*tau/count
    const col=[0xc57232,0xc78241,0xe29b54,0xc37435,0xd78d43][i%5]
    for(const j of [-1,0,1]){
      const stave=s.plank(0,.41*j,j?-.033:0,.187,.417,.043,col)
      stave.rotation.x=-j*.163
      s.plank(.086,.41*j,j?-.013:.02,.009,.416,.005,teak).rotation.x=-j*.163
      const rim=s.plank(0,.411*j+(j===0?.194:0),j?-.036:0,.181,.068,.054,iron,false)
      rim.rotation.x=stave.rotation.x
      if(j)s.ball(0,.411*j,-.006,.014,0xa9a6a1)
    }
    const obj=s.finish('Douelle '+i),hoop=new T.Group()
    hoop.rotation.y=a;hoop.add(obj);body.add(hoop)
    const duration=.46+r()*.435
    let dist=i%2===0?1.59+r()*.31:1.04+r()*.238
    if(Math.abs(Math.cos(a))<.5)dist=1.04+r()*.24
    if(i===4)dist=.92
    if(i===3)dist=1
    const spin=.24*(r()-.5),twist=i%2?.28:-.13
    const turns=(i%3===0?tau:0)+pi/2
    ticks.push(t=>{
      const u=clamp(t/duration),bounce=roll((t-duration)/.18)
      obj.position.set(spin*u,.644-.575*u+4*u*(1-u)*(.1+duration*duration*.86)+.085*bounce,
                        .482+(dist-.482)*(u*(2-u))+.052*clamp((t-duration)/.18))
      obj.rotation.set(turns*u+.12*bounce,twist*u,0,'YXZ')
    })
  }
  // Rim, lid and lower band follow separate spinning arcs.
  for(let k=0;k<3;k++){
    const s=new Shop()
    if(k===2){
      s.tube(0,0,0,.427,.427,.049,teak,36)
      for(let j=-2;j<=2;j++){
        const w=Math.sqrt(.416**2-(.152*j)**2)*2
        s.plank(0,.025,j*.152,w,.005,.009,walnut)
      }
      s.tube(.217,.03,0,.051,.056,.035,dark)
      s.ring(0,0,0,.42,.025,walnut).rotation.x=pi/2
    }else{
      for(let j=0;j<3;j++)s.ring(0,(j-1)*.025,0,.458,.018,j===2?0xa9a8a0:iron).rotation.x=pi/2
      for(let j=0;j<10;j++)s.ball(.472*cos(j*tau/10),0,.472*sin(j*tau/10),.018,gold)
    }
    const obj=s.finish(['Cercle bas','Cercle haut','Couvercle'][k])
    body.add(obj)
    const start=[.12,1.136,1.255][k],target=[V(.443,0,2.51),V(1.38,0,-2.39),V(-2.41,0,1.09)][k]
    const dur=[.73,.968,1.18][k]
    ticks.push(t=>{
      const f=clamp(t/dur),bounce=roll((t-dur)/.27),second=roll((t-dur-.27)/.122)
      obj.position.copy(target).multiplyScalar(f)
      obj.position.y=start+(.055-start)*f+4*f*(1-f)*[.53,1.28,2.43][k]+.213*bounce+.065*second
      obj.rotation.set((k===0?pi:tau)*f+.31*bounce+.09*second,2.8*f,0,'YXZ')
    })
  }

  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({color:0xffebce,opacity:.66,transparent:true,depthWrite:false}),20)
  const chips=new T.InstancedMesh(new T.BoxGeometry(.035,.129,.034),new T.MeshLambertMaterial({color:oak}),38)
  const matrix=new T.Object3D()
  group.add(dust,chips);dust.frustumCulled=chips.frustumCulled=false
  for(const cloud of [dust,chips]){
    for(let i=0;i<cloud.count;i++){
      const a=i*2.39, dist=.91+r()*1.34,duration=(cloud===dust?.31:.72)+r()*.4, phase=r()
      ticks.push(t=>{
        if(!cloud.visible)return
        const u=clamp(t/duration), radius=.37+dist*(1-(1-u)*(1-u))
        const size=cloud===dust?.124*roll(u)*(.4+phase):.45+.53*phase
        matrix.position.set(radius*cos(a),cloud===dust?.35+.82*phase+u*.44:(1.1*(1-u)+5.6*phase*u*(1-u)+.03),radius*sin(a))
        matrix.rotation.set(u*pi*4+pi/2,a+u*5,0)
        matrix.scale.setScalar(size*(cloud===dust?1:clamp((1-u)*6)))
        matrix.updateMatrix();cloud.setMatrixAt(i,matrix.matrix)
      })
    }
  }
  function update(time:number){
    const t=time-3
    let rock=0
    for(const at of [.6,1.45,2.45]){
      const dt=time-at
      if(dt>0&&dt<.54)rock+=.174*sin(dt*26)*Math.exp(-5.4*dt)*(at===1.45?-1:1)
    }
    body.rotation.z=rock
    const pressure=roll((time-2.7)/.3)
    body.scale.set(1+.086*pressure,1-.1*pressure,1+.086*pressure)
    body.position.y=.006+.424*Math.abs(rock)
    ao.visible=t<.21
    dust.visible=t>0&&t<.71;chips.visible=t>0&&t<1.12
    ticks.forEach(fn=>fn(t));dust.instanceMatrix.needsUpdate=chips.instanceMatrix.needsUpdate=true
  }
  update(0)
  return {group,update}
}
