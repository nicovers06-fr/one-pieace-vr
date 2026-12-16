import * as T from 'three'
import { World, SessionMode, ReferenceSpaceType, createSystem } from '@iwsdk/core'
import { createActors } from './actors'
import { createSea } from './sea'
import { createGalley } from './galley'
import { createDuck } from './duck'
import { createMary } from './mary'
import { createBarrel } from './barrel'
import { createSound } from './sound'
import { navigation,duckX,duckZ } from './navigation'

const el=(id:string)=>document.getElementById(id)!
const button=(id:string,icon:string,label:string)=>{
  const b=el(id)
  b.setAttribute('aria-label',label);b.title=label
  b.querySelector('use')!.setAttribute('href','#'+icon)
}

async function start(){
  const world=await World.create(el('world'),{
    xr:{sessionMode:SessionMode.ImmersiveVR,referenceSpace:ReferenceSpaceType.LocalFloor,offer:'none',features:{handTracking:false}},
    features:{spatialUI:false,locomotion:false,grabbing:false,physics:false},
    input:{canvasPointerEvents:false},
    render:{near:.038,far:500,fov:52,camera:{position:[0,0,0]}},
  })
  const {scene,renderer,camera}=world
  const touch=matchMedia('(pointer:coarse)').matches
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,touch?1.35:1.75))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const sun=new T.DirectionalLight(0xffefd7,2.13)
  sun.position.set(-9,16,8)
  const span=7
  Object.assign(sun.shadow.camera,{top:span,bottom:-span,left:-span,right:span,near:6,far:38})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.setScalar(touch?768:1024)
  sun.shadow.normalBias=.016;sun.shadow.bias=-.0002;sun.shadow.radius=2
  sun.castShadow=true
  const fill=new T.HemisphereLight(0xfffaff,0xffe6d9,1.96)
  const bounce=new T.DirectionalLight(0xd0eeff,.52);bounce.position.set(1,3,-7)
  scene.add(sun,fill,bounce)
  const people=createActors()
  const sea=createSea(duckX,duckZ),mary=createMary(),galley=createGalley(),duck=createDuck(),barrel=createBarrel()
  duck.group.position.set(duckX,0,duckZ);duck.group.rotation.y=-Math.PI/2
  el('status').textContent='Préparation des personnages…'
  const actors=await people
  el('status').textContent='Ouverture de la cambuse…'
  for(const item of [sea.group,mary,galley,duck.group,barrel.group,actors.group]){
    world.createTransformEntity(item)
  }
  const audio=createSound(),slider=el('seek') as HTMLInputElement
  const total=18
  let time=0,playing=false,poster=true,sound=true,last=-1,previousSecond=-1
  const close=()=>{
    el('manual').hidden=true;el('locations').hidden=true;el('shots').setAttribute('aria-expanded','false')
  }
  const clean=()=>{
    close()
    const hidden=el('hud').classList.toggle('conceal')
    button('clean','eye',hidden?'Afficher les commandes':'Masquer les commandes')
  }
  const display=()=>{
    slider.value=String(time)
    slider.style.setProperty('--p',(time/total*100)+'%')
    const second=Math.floor(time)
    if(second!==previousSecond){el('seconds').textContent='0:'+String(second).padStart(2,'0');previousSecond=second}
  }
  function play(state:boolean){
    playing=state
    if(playing){
      if(time>=total||poster)time=0
      poster=false;audio.enable(sound);close()
    }
    button('toggle',playing?'pause':time===total?'again':'play',playing?'Pause':time===total?'Rejouer':'Lire la scène')
    display()
  }
  function toggle(){play(!playing)}
  function replay(){time=0;play(true)}
  el('toggle').onclick=toggle;el('replay').onclick=replay;el('clean').onclick=clean
  el('audio').onclick=()=>{
    sound=!sound;audio.enable(sound)
    button('audio',sound?'sound':'mute',sound?'Couper le son':'Activer le son')
  }
  const move=navigation(world,{toggle,replay,clean,close})
  el('shots').onclick=()=>{
    const show=el('locations').hidden;close()
    el('locations').hidden=!show;el('shots').setAttribute('aria-expanded',String(show))
  }
  el('helpButton').onclick=()=>{const show=el('manual').hidden;close();el('manual').hidden=!show}
  el('exitHelp').onclick=close
  el('full').hidden=!document.fullscreenEnabled
  el('full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen().catch(()=>{})
  }
  document.addEventListener('fullscreenchange',()=>button('full',document.fullscreenElement?'shrink':'enlarge',document.fullscreenElement?'Quitter le plein écran':'Plein écran'))
  let resume=false
  slider.onpointerdown=()=>{resume=playing;play(false)}
  slider.onpointerup=()=>{if(resume&&time<total)play(true);resume=false}
  slider.oninput=()=>{time=slider.valueAsNumber;poster=false;play(false)}
  slider.onchange=()=>{if(resume&&time<total)play(true);resume=false}
  slider.onpointercancel=()=>{resume=false}
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!world.session)play(false)})
  if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{el('vr').hidden=!ok}).catch(()=>{})
  el('vr').onclick=()=>{audio.enable(sound);world.launchXR()}

  const choreograph=()=>{
    const frame=poster?14.68:time
    if(last===frame)return
    actors.update(frame);barrel.update(frame);last=frame
    renderer.shadowMap.needsUpdate=true
  }
  choreograph()
  let elapsed=0
  class Voyage extends createSystem({}){
    update(dt:number){
      move(dt)
      if(playing){
        time=Math.min(total,time+dt)
        if(time===total)play(false)
        display()
      }
      choreograph()
      elapsed+=dt
      sea.update(elapsed);duck.update(elapsed)
      audio.update(time,playing,camera)
    }
  }
  world.registerSystem(Voyage)
  if(import.meta.env.DEV)window.dispatchEvent(new CustomEvent('scene-ready',{detail:world}))
  world.addCleanup(()=>audio.dispose())
  await world.requestRender()
  el('loader').hidden=true
}
start().catch(e=>{
  console.error(e)
  el('status').textContent='Impossible de charger la scène. Vérifie que WebGL 2 est actif et que les modèles sont accessibles. '+String(e)
})
