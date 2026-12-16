import type {World} from '@iwsdk/core'
import * as T from 'three'
import type {View} from './timeline'
const clamp=T.MathUtils.clamp
function captionPanel(camera:T.PerspectiveCamera){
  const c=document.createElement('canvas'), ctx=c.getContext('2d')!
  c.width=1536;c.height=192
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const screen=new T.Mesh(new T.PlaneGeometry(2.16,.27),new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
  screen.position.set(0,-.55,-2.16)
  screen.renderOrder=1024
  screen.visible=false
  screen.frustumCulled=false
  camera.add(screen)
  let last=''
  return (line:string)=>{
    if(last===line)return
    last=line
    screen.visible=!!line
    if(!line)return
    ctx.clearRect(0,0,c.width,c.height)
    ctx.font='500 47px Outfit, sans-serif'
    const rows=['']
    for(const word of line.split(' ')){
      const i=rows.length-1, more=(rows[i]+' '+word).trim()
      if(ctx.measureText(more).width>1440)rows.push(word)
      else rows[i]=more
    }
    const w=Math.min(1536,80+Math.max(...rows.map(s=>ctx.measureText(s).width)))
    const h=57*rows.length+26
    ctx.beginPath();ctx.roundRect((1536-w)/2,(192-h)/2,w,h,34)
    ctx.fillStyle='rgba(4,23,41,.88)';ctx.fill()
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffaec'
    rows.forEach((s,i)=>ctx.fillText(s,768,96+57*(i-(rows.length-1)/2)))
    map.needsUpdate=true
  }
}
export function navigation(world:World,command:(key:string)=>void,canMove:()=>boolean){
  const {player,camera,renderer}=world
  const canvas=renderer.domElement, keys=new Set<string>()
  const front=new T.Vector3(),right=new T.Vector3(),walk=new T.Vector3(),up=new T.Vector3(0,1,0)
  const stick=document.getElementById('stick')!,knob=stick.querySelector('i')!
  const paint=captionPanel(camera)
  let turn=false,sx=0,sy=0,height=0
  let drag=-1,x=0,y=0,angle=0
  const previous=new Map<string,boolean>()
  function reset([eye,target,fov]:View,wide=1.36){
    const aspect=innerWidth/innerHeight
    const direction=new T.Vector3(...target).sub(new T.Vector3(...eye)).normalize()
    player.position.set(...eye)
    player.rotation.y=Math.atan2(-direction.x,-direction.z)
    angle=Math.asin(direction.y)
    if(renderer.xr.isPresenting){
      // Rotate the tracking origin around the viewer. Head pitch stays native.
      player.rotation.y-=Math.atan2(2*(camera.quaternion.w*camera.quaternion.y+camera.quaternion.x*camera.quaternion.z),
        1-2*(camera.quaternion.x**2+camera.quaternion.y**2))
      player.position.y-=1.62
      const offset=camera.position.clone().setY(0).applyAxisAngle(up,player.rotation.y)
      player.position.sub(offset)
    }else{
      camera.position.set(0,0,0)
      camera.rotation.set(angle,0,0,'YXZ')
      camera.aspect=aspect
      camera.fov=Math.min(111,360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,wide/aspect)))
      camera.updateProjectionMatrix()
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!canMove()||drag!==-1||renderer.xr.isPresenting)return
    drag=e.pointerId;x=e.clientX;y=e.clientY;canvas.setPointerCapture(drag)
  })
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag||!canMove())return
    const factor=e.pointerType==='touch'?.005:.003
    player.rotation.y-=(e.clientX-x)*factor
    angle=clamp(angle-(e.clientY-y)*factor,-1.55,1.55)
    camera.rotation.x=angle;x=e.clientX;y=e.clientY
  })
  canvas.onlostpointercapture=()=>drag=-1
  const bind=(e:PointerEvent)=>{
    const b=stick.getBoundingClientRect(),a=b.width*.33
    const dx=e.clientX-b.x-b.width/2,dy=e.clientY-b.y-b.height/2
    const scale=1/Math.max(a,Math.hypot(dx,dy))
    sx=dx*scale;sy=dy*scale
    knob.style.transform='translate('+sx*a+'px,'+sy*a+'px)'
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);bind(e)}
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))bind(e)}
  stick.onlostpointercapture=()=>{sx=sy=0;knob.style.transform=''}
  for(const [id,value] of [['up',1],['down',-1]] as const){
    const el=document.getElementById(id)!
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);height=value}
    el.onlostpointercapture=()=>height=0
  }
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!canMove())return
    const k=e.code
    if(k==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
    if(['KeyW','KeyS','KeyA','KeyD','KeyE','KeyF','ShiftLeft','ShiftRight'].includes(k))keys.add(k)
    if(['Space','KeyM','KeyV','KeyC','KeyR','ArrowLeft','ArrowRight'].includes(k)){
      e.preventDefault()
      if(!e.repeat)command(k)
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{keys.clear();height=sx=sy=0})
  const key=(k:string)=>Number(keys.has(k))
  function update(dt:number,caption:string){
    const xr=renderer.xr.isPresenting
    paint(xr?caption:'')
    if(!canMove())return
    let dx=sx+key('KeyD')-key('KeyA'),dz=-sy+key('KeyW')-key('KeyS'),dy=height+key('KeyE')-key('KeyF')
    if(xr&&world.session){
      for(const src of world.session.inputSources){
        const pad=src.gamepad
        if(!pad)continue
        const stick=(i:number)=>Math.abs(pad.axes[i])>.15?pad.axes[i]:0
        const left=src.handedness==='left'
        if(left){dx+=stick(2);dz-=stick(3)}
        else{
          dy-=stick(3)
          const axis=stick(2)
          if(!turn&&Math.abs(axis)>.7){
            const r=-Math.sign(axis)*Math.PI/6
            const offset=camera.position.clone().applyAxisAngle(up,player.rotation.y)
            player.position.add(offset).sub(offset.applyAxisAngle(up,r))
            player.rotation.y+=r;turn=true
          }
          if(Math.abs(axis)<.28)turn=false
        }
        for(const [i,name] of [[4,left?'ArrowLeft':'Space'],[5,left?'ArrowRight':'KeyR'],[3,left?'KeyC':'KeyV']] as const){
          const down=!!pad.buttons[i]?.pressed, id=src.handedness+i
          if(down&&!previous.get(id))command(name)
          previous.set(id,down)
        }
      }
    }
    if(!dx&&!dz&&!dy)return
    camera.getWorldDirection(front)
    front.y=0;front.normalize();right.crossVectors(front,up)
    const speed=xr?1.95:keys.has('ShiftLeft')||keys.has('ShiftRight')?8:2.56
    walk.copy(front).multiplyScalar(dz).addScaledVector(right,dx).addScaledVector(up,dy).clampLength(0,1)
    player.position.addScaledVector(walk,speed*Math.min(.08,dt))
  }
  return {reset,update}
}
