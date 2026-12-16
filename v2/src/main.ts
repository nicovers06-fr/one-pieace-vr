import {World, SessionMode, ReferenceSpaceType, createSystem} from '@iwsdk/core'
import {createStage} from './stage'
import {navigation} from './navigation'
import {createScore} from './score'
import {at,clock,duration,shots,type View} from './timeline'

const el=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const icon=(id:string,name:string)=>el(id).querySelector('use')!.setAttribute('href','#i-'+name)
const video=el<HTMLVideoElement>('film'),scrub=el<HTMLInputElement>('scrub')
const meter=document.querySelector('progress')!
const two=(n:number)=>String(n).padStart(2,'0')
let notice=0
function notify(text:string){
  el('toast').textContent=text;el('toast').hidden=false
  clearTimeout(notice)
  notice=window.setTimeout(()=>el('toast').hidden=true,2500)
}
async function start(){
  const world=await World.create(el('world'),{
    xr:{sessionMode:SessionMode.ImmersiveVR,referenceSpace:ReferenceSpaceType.LocalFloor,offer:'none'},
    features:{spatialUI:false,locomotion:false,grabbing:false,physics:false},
    input:{canvasPointerEvents:false,profilesPath:location.protocol!=='file:'&&/Quest 3/i.test(navigator.userAgent)?'./profiles':undefined},
    render:{near:.038,far:600,fov:55,camera:{position:[0,0,0]}}
  })
  const {renderer}=world
  renderer.setPixelRatio(Math.min(1.45,devicePixelRatio))
  meter.value=10
  const scene=await createStage(video,f=>meter.value=10+f*76)
  world.createTransformEntity(scene.group)
  const score=createScore()
  const supported=await navigator.xr?.isSessionSupported('immersive-vr').catch(()=>false)??false
  let mode:'cover'|'story'|'cinema'='cover',playing=false,sound=true,sub=true,near=false
  let time=0,coverTime=0,prevId='',url='',videoName='',lastTick=performance.now(),seekResume=false
  let current=at(0),dirty=true
  const modal=()=>document.querySelector('dialog[open]')!==null
  const nav=navigation(world,command,()=>mode!=='cover'&&!modal())
  function frame(){
    if(mode==='cover'){
      const ratio=innerWidth/innerHeight
      if(ratio<.8)nav.reset([[-.32,1.35,2.4],[.245,1.066,0],49],0)
      else{
        const shift=.158*Math.min(2.15,ratio)*1.92
        nav.reset([[-shift,1.14,1.92],[-shift,1.21,0],47],0)
      }
    }else if(mode==='cinema'){
      const seat:View=[[0,1.61,near?2.45:3.58],[0,1.61,-4],43]
      nav.reset(seat,1.72)
    }else nav.reset(near?current.shot.near:current.shot.view)
  }
  function length(){return mode==='cinema'?video.duration||0:duration}
  let hide=0
  function wake(){
    clearTimeout(hide)
    document.body.classList.remove('resting')
    if(!playing)return
    hide=window.setTimeout(()=>{
      if(playing&&!modal()&&!document.querySelector('#panel :focus-visible'))document.body.classList.add('resting')
    },3350)
  }
  window.addEventListener('pointermove',wake,{passive:true})
  window.addEventListener('pointerdown',wake,{passive:true})
  window.addEventListener('keydown',wake)
  window.addEventListener('focusin',wake)
  function showControls(){
    wake()
    const cinema=mode==='cinema'
    document.body.classList.toggle('cover',mode==='cover')
    el('hud').hidden=mode==='cover'
    el('sub').hidden=cinema
    el('cuts').hidden=cinema
    el('sub').setAttribute('aria-pressed',String(sub))
    el('audio').setAttribute('aria-pressed',String(sound))
    el('toggle').setAttribute('aria-label',playing?'Pause':'Lecture')
    el('prev').title=cinema?'Reculer de 10 s':'Chapitre précédent'
    el('next').title=cinema?'Avancer de 10 s':'Chapitre suivant'
    icon('toggle',playing?'pause':'play');icon('audio',sound?'audio':'mute')
    scrub.max=String(length())
    el('total').textContent=clock(length())
    video.muted=!sound
  }
  function play(value:boolean){
    playing=value
    lastTick=performance.now()
    if(playing&&time>=length())seek(0)
    if(mode==='cinema'){
      if(playing)void video.play().catch(e=>{
        if(e.name!=='AbortError'&&mode==='cinema'){playing=false;showControls();notify('Lecture impossible. Essaie une vidéo MP4 ou WebM compatible.')}
      })
      else video.pause()
    }
    score.enable(playing&&sound&&mode==='story')
    showControls()
  }
  function seek(s:number){
    time=Math.max(0,Math.min(length(),s))
    if(mode==='cinema'&&Number.isFinite(video.duration))video.currentTime=time
    dirty=true
  }
  function dropFilm(){
    if(!url)return
    video.pause();video.removeAttribute('src');video.load()
    URL.revokeObjectURL(url);url=''
  }
  function enter(next:typeof mode,when=0,run=true){
    if(next!=='cinema')dropFilm()
    mode=next;near=false;prevId='';dirty=true;time=when
    el('toast').hidden=true
    current=at(when)
    play(next!=='cover'&&run)
    frame()
  }
  function chapter(index:number,run=true){enter('story',shots[Math.max(0,Math.min(shots.length-1,index))].start,run)}
  function change(n:number){
    if(mode==='cinema')seek(time+n*10)
    else chapter(current.shot.index+n,playing)
  }
  function command(k:string){
    switch(k){
      case 'Space':play(!playing);break
      case 'ArrowRight':change(1);break
      case 'ArrowLeft':change(-1);break
      case 'KeyV':near=!near;frame();break
      case 'KeyR':near=false;frame();break
      case 'KeyM':sound=!sound;score.enable(sound&&playing&&mode==='story');showControls();break
      case 'KeyC':sub=!sub;showControls();break
    }
  }
  for(const s of shots){
    const button=document.createElement('button')
    button.innerHTML='<i>'+two(s.index+1)+'</i><span>'+s.title+'</span><time>'+clock(s.start)+'</time>'
    button.onclick=()=>{el<HTMLDialogElement>('contents').close('skip');chapter(s.index)}
    el('list').append(button)
    if(s.index){
      const cut=document.createElement('i')
      cut.style.left=s.start*100/duration+'%'
      el('cuts').append(cut)
    }
  }
  function dialog(id:string){
    const box=el<HTMLDialogElement>(id)
    const resume=playing
    if(playing)play(false)
    box.returnValue=''
    box.onclose=()=>{if(resume&&box.returnValue!=='skip'&&mode!=='cover')play(true)}
    box.showModal()
  }
  document.querySelectorAll<HTMLDialogElement>('dialog').forEach(box=>{
    box.querySelector<HTMLButtonElement>('[data-close]')!.onclick=()=>box.close()
    box.onclick=e=>{
      if(e.target!==box)return
      const r=box.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()
    }
  })
  el('chapters').onclick=()=>{
    Array.from(el('list').children).forEach((b,i)=>b.setAttribute('aria-current',String(mode==='story'&&i===current.shot.index)))
    dialog('contents')
    el('list').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
  }
  el('begin').onclick=()=>chapter(0)
  el('home').onclick=()=>enter('cover')
  el('help').onclick=()=>dialog('info')
  el('open').onclick=()=>dialog('cinema')
  el('browse').onclick=()=>el('file').click()
  el<HTMLInputElement>('file').onchange=e=>{
    const input=e.target as HTMLInputElement
    const f=input.files?.[0]
    if(!f)return
    input.value=''
    el<HTMLDialogElement>('cinema').close('skip')
    dropFilm()
    url=URL.createObjectURL(f);videoName=f.name;video.src=url
    enter('cinema')
  }
  video.onloadedmetadata=showControls
  video.ondurationchange=showControls
  video.onended=()=>play(false)
  video.onerror=()=>{
    if(!url)return
    enter('cover')
    notify('Impossible de lire ce film sur cet appareil.')
  }
  for(const [id,k] of Object.entries({toggle:'Space',prev:'ArrowLeft',next:'ArrowRight',view:'KeyV',center:'KeyR',audio:'KeyM',sub:'KeyC'})){
    el(id).onclick=e=>{(e.currentTarget as HTMLElement).blur();command(k)}
  }
  el('full').hidden=!document.fullscreenEnabled
  el('full').onclick=()=>void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('Plein écran indisponible.'))
  scrub.onpointerdown=e=>{
    seekResume=playing
    if(playing)play(false)
    scrub.setPointerCapture(e.pointerId)
  }
  scrub.onlostpointercapture=()=>{if(seekResume&&time<length())play(true);seekResume=false}
  scrub.oninput=()=>seek(scrub.valueAsNumber)
  el('vrNote').textContent=supported?'Casque WebXR disponible.':!isSecureContext?
    'WebXR nécessite une adresse HTTPS ou localhost.':'Ce navigateur ne signale aucun casque disponible. La vue 3D reste accessible ici.'
  el('vr').onclick=()=>{
    if(!supported){dialog('info');el('vrNote').scrollIntoView({block:'nearest'});return}
    if(mode!=='cinema'&&sound)score.enable(true)
    world.launchXR()
    setTimeout(()=>{if(!renderer.xr.isPresenting&&!world.sessionRequestPending)notify('La session VR n’a pas démarré.')},4000)
  }
  let needsXRFrame=false
  renderer.xr.addEventListener('sessionstart',()=>{
    if(mode==='cover')chapter(0)
    needsXRFrame=true
  })
  renderer.xr.addEventListener('sessionend',()=>{
    play(false)
    requestAnimationFrame(()=>requestAnimationFrame(frame))
  })
  window.addEventListener('resize',()=>{if(!renderer.xr.isPresenting)frame()})
  window.addEventListener('pagehide',dropFilm)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&playing&&!renderer.xr.isPresenting)play(false)
  })
  function updateReadout(){
    el('elapsed').textContent=clock(time)
    scrub.value=String(time)
    scrub.style.setProperty('--progress',time*100/(length()||1)+'%')
  }
  const line=el('line')
  let previousTick=-1
  class Voyage extends createSystem({}){
    update(dt:number){
      const now=performance.now()
      const delta=Math.min(.33,(now-lastTick)*.001)
      lastTick=now
      if(mode==='cover')coverTime+=dt
      else if(mode==='cinema')time=video.currentTime
      else if(playing){
        time=Math.min(duration,time+delta)
        if(time===duration){dirty=true;play(false);notify('Fin du voyage · Lecture pour recommencer')}
      }
      current=at(time)
      const {shot,progress,local}=current
      const id=mode==='story'?shot.id:mode
      if(prevId!==id||needsXRFrame){
        if(!needsXRFrame&&prevId!==id)near=false
        frame();needsXRFrame=false
        if(prevId&&mode==='story'&&playing)el('world').animate([{opacity:.55},{opacity:1}],{duration:225})
        prevId=id;dirty=true
        el('current').querySelector('small')!.textContent=mode==='story'?two(shot.index+1)+' / 15':'Cinéma'
        el('current').querySelector('strong')!.textContent=mode==='story'?shot.title:videoName
      }
      if(mode!=='story'||dirty||playing)scene.render(id,progress,mode==='story'?local:mode==='cinema'?time:coverTime)
      if(dirty||Math.floor(time*24)!==previousTick){updateReadout();previousTick=Math.floor(time*24)}
      dirty=false
      const subtitle=sub&&mode==='story'?current.line:''
      if(line.textContent!==subtitle){line.textContent=subtitle;line.hidden=!subtitle}
      nav.update(dt,subtitle)
    }
  }
  world.registerSystem(Voyage)
  showControls()
  meter.value=96
  await world.requestRender()
  el('loading').hidden=true
  if(import.meta.env.DEV)window.dispatchEvent(new CustomEvent('scene-ready',{detail:world}))
}
start().catch(e=>{
  console.error(e)
  meter.hidden=true
  el('status').textContent='Chargement impossible. Vérifie que WebGL 2 est actif et que tous les modèles sont accessibles. '+e.message
})
