import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createOcean} from './ocean'
import {createVortex,vortexY} from './vortex'
import {createPort} from './port'
import {createPerformers} from './performers'
import {createCrew} from './crew'
import {createSalon} from './salon'
import {createPantry} from './pantry'
import {createDeck} from './deck'
import {createTender,seaHeight} from './tender'
import {createBarrel} from './barrel'
const {cos,sin,PI}=Math
const smooth=T.MathUtils.smoothstep
const models=['luffy','koby','alvida-v3','Lady-Mary','Miss-Love-Duck']

async function readModels(progress:(n:number)=>void){
  const loader=new GLTFLoader()
  let count=0
  const parts:Record<string,T.Group>={}
  for(const key of models){
    const tag=document.getElementById('glb-'+key)
    if(tag){
      const str=atob(tag.textContent!)
      const bytes=new Uint8Array(str.length)
      for(let j=0;j<str.length;j++)bytes[j]=str.charCodeAt(j)
      tag.remove()
      parts[key]=(await loader.parseAsync(bytes.buffer,'')).scene
    }else{
      parts[key]=(await loader.loadAsync('./models/'+key+'.glb')).scene
    }
    progress(++count/models.length)
  }
  return parts
}

// A short sunburst and a ring expanding out from the contact point.
function impact(){
  const group=new T.Group(),geo=new T.BufferGeometry(),pts:number[]=[],colors:number[]=[]
  for(let i=0;i<32;i++){
    const a=PI*i/16,rad=i%2===0?.85+(i%7)*.078:.58
    const c=new T.Color(i%3?0xffef9d:0xffffff)
    for(const [angle,r] of [[a-.058,.28],[a,rad],[a+.058,.28]]){
      pts.push(cos(angle)*r,sin(angle)*r,(i%3)*.035)
      colors.push(c.r,c.g,c.b)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mat=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,vertexColors:true,depthWrite:false})
  const ring=new T.Mesh(new T.RingGeometry(.48,.496,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,side:T.DoubleSide}))
  group.add(new T.Mesh(geo,mat),ring)
  return {group,update(id:string,p:number){
    const launch=id==='launch', f=(p-(launch?.521:.44))/.084
    group.visible=(launch||id==='rebound')&&f>=0&&f<1
    if(!group.visible)return
    group.position.set(launch?1.18:-.19,1.36,.34)
    group.scale.setScalar((launch?1.22:.82)*(.26+Math.sqrt(f)))
    ring.scale.setScalar(1+f)
    mat.opacity=ring.material.opacity=1-smooth(f,.24,1)
  }}
}

function rescue(){
  const group=new T.Group()
  const hemp=new T.MeshStandardMaterial({color:0xad703d})
  const hoop=new T.Mesh(new T.TorusGeometry(.564,.031,6,36),hemp)
  hoop.rotation.x=PI/2
  group.add(hoop)
  for(const side of [-1,1]){
    const thread=new T.Mesh(new T.CylinderGeometry(.021,.022,1,7),hemp)
    thread.position.set(.28*side,.5,0)
    thread.rotation.z=.51*side
    thread.scale.y=1.145
    group.add(thread)
  }
  const cord=new T.Mesh(new T.CylinderGeometry(.028,.03,1,8),hemp)
  group.add(cord)
  return {group,update(p:number,root:T.Group){
    group.visible=p>.22
    const raise=1-smooth(p,.22,.53)
    group.position.copy(root.position)
    group.position.y+=.54+raise*6.6
    const l=8.5-group.position.y
    cord.position.y=1+l/2
    cord.scale.y=l
  }}
}
export async function createStage(video:HTMLVideoElement,progress:(value:number)=>void){
  const assets=await readModels(progress)
  const duck=assets['Miss-Love-Duck'],liner=assets['Lady-Mary']
  const group=new T.Group(),boat=new T.Group()
  const ocean=createOcean(),vortex=createVortex(),port=createPort(),crew=createCrew()
  const actors=createPerformers(assets),salon=createSalon(),pantry=createPantry()
  const tender=createTender(),deck=createDeck(),barrel=createBarrel(),burst=impact(),lift=rescue()
  const light=new T.HemisphereLight(0xfffaf0,0xffd8be,1.86)
  const sun=new T.DirectionalLight(0xfff0d7,2.06)
  sun.position.set(-7,11,7)
  const film=new T.Group()
  const matte=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x101b23}))
  const plane=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}))
  plane.position.z=.01
  film.add(matte,plane)
  film.position.set(0,1.61,-4)
  function videoSize(){
    const a=video.videoWidth/video.videoHeight
    const w=Math.min(9,5.25*a),h=w/a
    plane.scale.set(w,h,1)
    matte.scale.set(w+.135,h+.135,1)
    const tex=new T.VideoTexture(video)
    tex.colorSpace=T.SRGBColorSpace
    plane.material.map?.dispose()
    plane.material.map=tex
    plane.material.needsUpdate=true
  }
  video.addEventListener('loadedmetadata',videoSize)
  boat.add(tender.group)
  group.add(ocean.group,vortex.group,liner,duck,boat,port.group,salon.group,pantry.group,deck.group,crew.group,actors.group,barrel.group,burst.group,lift.group,light,sun,film)
  group.name='East Blue'
  function render(id:string,p:number,t:number){
    const inBoat=id==='boat'||id==='horizon',eddy=id==='vortex',found=id==='drift',cover=id==='cover',approach=id==='approach'
    const onDeck=cover||['raid','challenge','rebound','launch','watch'].includes(id)
    film.visible=id==='cinema'
    ocean.update(t,eddy)
    vortex.group.visible=eddy
    if(eddy)vortex.update(p,t)
    port.group.visible=id==='port'
    if(port.group.visible)port.update(p,t)
    salon.group.visible=id==='salon'
    if(salon.group.visible)salon.update(p,t)
    deck.group.visible=onDeck
    if(onDeck)deck.update(id,p,t)
    pantry.update(id,p,t)
    crew.update(id,p,t)
    burst.update(id,p)
    liner.visible=found||approach||id==='watch'||id==='boat'
    if(liner.visible){
      if(found)liner.position.set(-3,.08,-10.65)
      else if(approach)liner.position.set(0,0,0)
      else if(id==='boat')liner.position.set(-32,0,-36-1.6*t)
      else liner.position.set(5,0,-63)
      liner.rotation.z=.006*sin(t*1.12)
      liner.rotation.x=.009*sin(t*.71)
    }
    duck.visible=approach||(onDeck&&id!=='watch')||id==='boat'
    if(duck.visible){
      if(approach)duck.position.set(15-5*p,0,-31+10*p)
      else if(id==='boat')duck.position.set(23,0,-52-1.6*t)
      else if(cover)duck.position.set(-6,0,-28)
      else duck.position.set(9,0,-33)
      duck.rotation.set(.013*sin(t*.67),-PI/2,.017*sin(t*.92),'YXZ')
    }
    boat.visible=inBoat||eddy
    if(boat.visible){
      tender.update(p,t,!eddy)
      if(eddy){
        const r=9.8-6.15*p,a=-.28+t*.685+.82*p*p
        boat.position.set(r*cos(a),vortexY(r,a,t)+.2,r*sin(a))
        boat.rotation.set(.13*sin(t*2.7),-a-.28,.12+.38*p,'YXZ')
      }else{
        const z=id==="horizon"?p*7:0
        boat.position.set(0,seaHeight(0,z,t)+.20,z)
        boat.rotation.set(.026*sin(t*1.62),.025*sin(t*.85),.028*cos(t*1.34))
      }
    }
    const aParent=inBoat?boat:group
    if(actors.group.parent!==aParent)aParent.add(actors.group)
    actors.update(inBoat?'boat':id,id==='horizon'?1:p,t)
    barrel.group.visible=eddy||found||id==='barrel'
    lift.group.visible=false
    if(barrel.group.visible){
      barrel.update(id==='barrel'?p:0,t)
      const b=barrel.group
      if(eddy){
        const r=5.8-5.22*p,a=2.4+t*.81+3*p*p
        b.position.set(r*cos(a),vortexY(r,a,t)-.23,r*sin(a))
        b.rotation.set(.45+.44*sin(3*t),-a,.32*cos(4*t),'YXZ')
      }else if(found){
        const level=smooth(p,.56,.99)
        b.position.set(-1.28+1.53*smooth(p,0,.62),-3.54+.084*sin(2*t)+4.86*level,-.8*level)
        b.rotation.set(.11*sin(t*1.76)*(1-level),.22*t,.08*sin(2.2*t))
        lift.update(p,b)
      }else{
        b.position.set(0,0,0)
        b.rotation.set(0,0,0)
      }
    }
  }
  return {group,render}
}
