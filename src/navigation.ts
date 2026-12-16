import * as T from 'three'
import type {World} from '@iwsdk/core'
const {min,max,sin,cos,atan2,PI}=Math
const $=(id:string)=>document.getElementById(id)!
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const cap=(n:number,v=1)=>max(-v,min(v,n))
const dead=(x:number)=>Math.sign(x)*max(0,(Math.abs(x)-.18)/.82)
export const duckX=11.6,duckZ=-25
const onDuck=(x:number,y:number,z:number)=>V(duckX-z,y,duckZ+x)

type Shot=[string,T.Vector3,T.Vector3,number]
const shots:Shot[]=[
  ['Dans la cambuse',V(0,1.51,4.52),V(0,1.23,0),52],
  ['Près du tonneau',V(-2.66,1.48,2.52),V(.2,1.28,-.38),62],
  ['Sur le Lady Mary',V(-5.4,6.42,-4.55),V(10,6.31,-25),65],
  ['Le Miss Love Duck',onDuck(-41,12,-19),onDuck(0,8.35,1.5),47],
  ['Sur le pont d’Alvida',onDuck(2.28,1.62,4),onDuck(0,2,-8),67],
  ['Les deux navires',V(-41,24,-58),V(0,6,-10),49],
  ['Cabine d’Alvida',onDuck(.26,1.58,-8.93),onDuck(0,1.18,-12.5),63],
]

export function navigation(world:World,actions:{toggle():void,replay():void,clean():void,close():void}){
  const {camera,player,renderer}=world
  const keys=new Set<string>(),panel=$('jump'),pad=$('pad'),stick=pad.firstElementChild as HTMLElement
  const xy=new T.Vector2(),front=new T.Vector3(),right=new T.Vector3(),offset=new T.Vector3()
  let yaw=0,pitch=0,altitude=0,pointer=-1,joystick=-1,previousX=0,previousY=0
  let current=0,fixed=true,inVR=false,vrTurnReady=true
  const buttons=new Set<string>()
  const orient=()=>{
    player.rotation.set(0,yaw,0)
    if(!inVR)camera.rotation.set(pitch,0,0,'YXZ')
  }
  function preset(index:number){
    const [,pos,aim,fov]=shots[index],aspect=innerWidth/innerHeight
    const location=pos.clone(),dir=aim.clone().sub(pos)
    yaw=atan2(-dir.x,-dir.z)
    pitch=atan2(dir.y,Math.hypot(dir.x,dir.z))
    if(!inVR){
      // Portrait framing keeps the entire cast within the aperture.
      let vfov=fov
      if(index===0&&aspect<1.38){
        location.z=min(6.7,max(pos.z,4.9/aspect))
        vfov=max(fov,min(110,2*Math.atan(3.33/(location.z*aspect))*180/PI))
      }else if((index===3||index===5)&&aspect<1.4){
        location.sub(aim).multiplyScalar(min(3.65,1.4/aspect)).add(aim)
      }else if(aspect<1)vfov=82
      camera.fov=vfov;camera.updateProjectionMatrix();camera.position.set(0,0,0)
    }else location.y=location.y<1.8?0:location.y-1.62
    player.position.copy(location);orient()
    current=index;fixed=true;actions.close()
  }
  shots.forEach(([name],i)=>{
    const b=document.createElement('button')
    b.innerHTML='<b>0'+(i+1)+'</b>'+name
    b.onclick=()=>preset(i);panel.append(b)
  })
  const canvas=renderer.domElement
  function move(x:number,z:number,h:number){
    if(!(x||z||h))return
    fixed=false
    camera.getWorldDirection(front)
    if(inVR)front.setY(0).normalize()
    right.set(cos(yaw),0,-sin(yaw))
    if(inVR)right.set(-front.z,0,front.x)
    offset.copy(front).multiplyScalar(z).addScaledVector(right,x)
    offset.y+=h;player.position.add(offset)
    player.position.x=cap(player.position.x,125)
    player.position.z=cap(player.position.z,125)
    player.position.y=max(inVR?-4.21:-2.61,min(80,player.position.y))
  }
  canvas.onpointerdown=e=>{
    if(inVR||pointer!==-1)return
    if($('hud').classList.contains('conceal')&&e.pointerType==='touch'){
      actions.clean();return
    }
    actions.close();(document.activeElement as HTMLElement)?.blur();canvas.setPointerCapture(e.pointerId)
    pointer=e.pointerId;previousX=e.clientX;previousY=e.clientY
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==pointer)return
    const factor=e.pointerType==='mouse'?.004:.0053
    yaw-=(e.clientX-previousX)*factor
    pitch=cap(pitch-(e.clientY-previousY)*factor,PI*.492)
    previousX=e.clientX;previousY=e.clientY;orient();fixed=false
  }
  canvas.onlostpointercapture=()=>{pointer=-1}
  canvas.onwheel=e=>{if(!inVR){e.preventDefault();move(0,-cap(e.deltaY*.004,1.4),0)}}
  const joystickMove=(e:PointerEvent)=>{
    if(e.pointerId!==joystick)return
    const box=pad.getBoundingClientRect(),r=box.width*.36
    xy.set((e.clientX-box.x-box.width*.5)/r,(box.y+box.height*.5-e.clientY)/r).clampLength(0,1)
    stick.style.transform='translate('+xy.x*r+'px,'+(-xy.y*r)+'px)'
  }
  pad.onpointerdown=e=>{joystick=e.pointerId;pad.setPointerCapture(joystick);joystickMove(e)}
  pad.onpointermove=joystickMove
  const resetPad=()=>{xy.set(0,0);joystick=-1;stick.style.transform=''}
  pad.onlostpointercapture=resetPad
  for(const [id,d] of [['rise',1],['sink',-1]] as const){
    $(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);altitude=d}
    $(id).onlostpointercapture=()=>{altitude=0}
  }
  const pressed=(...codes:string[])=>Number(codes.some(c=>keys.has(c)))
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||inVR)return
    if(e.code==='Escape'){actions.close();if($('hud').classList.contains('conceal'))actions.clean()}
    if(e.target instanceof HTMLInputElement&&e.code.startsWith('Arrow'))return
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)actions.toggle()}
    if(e.repeat)return
    if(e.code==='KeyR')actions.replay()
    if(e.code==='KeyH')actions.clean()
    if(/^Digit[1-7]$/.test(e.code)&&+e.code[5]<=shots.length)preset(+e.code[5]-1)
    keys.add(e.code)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{keys.clear();pointer=-1;altitude=0;resetPad()})
  window.addEventListener('resize',()=>{if(fixed&&!inVR)preset(current)})
  renderer.xr.addEventListener('sessionstart',()=>{
    inVR=true;keys.clear();buttons.clear();preset(0);actions.replay()
  })
  renderer.xr.addEventListener('sessionend',()=>{
    inVR=false;requestAnimationFrame(()=>requestAnimationFrame(()=>preset(0)))
  })
  function update(dt:number){
    dt=Math.min(.085,dt)
    if(!inVR){
      const vx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
      const vz=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')
      const speed=(pressed('ShiftLeft','ShiftRight')?10:3.6)*dt
      move((vx+xy.x)*speed,(vz+xy.y)*speed,(altitude+pressed('KeyE')-pressed('KeyF'))*speed)
      return
    }
    if(!world.session)return
    for(const src of world.session.inputSources){
      const pad=src.gamepad
      if(!pad)continue
      const x=dead(pad.axes[2]||0),y=dead(pad.axes[3]||0)
      function tap(n:number,f:()=>void){
        const id=src.handedness+n
        if(pad!.buttons[n]?.pressed){
          if(!buttons.has(id))f()
          buttons.add(id)
        }else buttons.delete(id)
      }
      if(src.handedness==='left'){
        const speed=(pad.buttons[1]?.pressed?6:1.9)*dt
        move(speed*x,-speed*y,0)
        tap(4,()=>preset((current+1)%shots.length));tap(5,()=>preset(0))
      }else if(src.handedness==='right'){
        if(Math.abs(x)<.31)vrTurnReady=true
        if(vrTurnReady&&Math.abs(x)>.68){
          // Rotate about the viewer, even if they walked away from the floor origin.
          const head=camera.getWorldPosition(new T.Vector3()),turn=-Math.sign(x)*PI/6
          player.position.sub(head).applyAxisAngle(V(0,1,0),turn).add(head)
          yaw+=turn;orient();vrTurnReady=false
        }
        move(0,0,-y*dt*1.72)
        tap(4,actions.toggle);tap(5,actions.replay)
      }
    }
  }
  preset(0)
  return update
}
