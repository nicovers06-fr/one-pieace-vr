// Original score. Pitches in the music rows are MIDI notes. Each row has six
// subdivisions; a zero lets the preceding note ring. Effects use Hz instead.
type Voice = 'reed' | 'lute' | 'bow' | 'bell' | 'drum' | 'slide' | 'air'
type Event = {
  at: number; length: number; voice: Voice; hz: number; end: number
  gain: number; pan: number; attack: number
}
type Style = 'sail' | 'dance' | 'soft' | 'storm' | 'sneak'
type Chord = [number, number, number]
const D:Chord=[50,54,57], A:Chord=[45,49,52], Bm:Chord=[47,50,54], G:Chord=[43,47,50]
const Em:Chord=[40,43,47], Dm:Chord=[50,53,57], Bb:Chord=[46,50,53], C:Chord=[48,52,55]
const F:Chord=[41,45,48], Am:Chord=[45,48,52]
const lengths:Record<string,number>={
  port:12,vortex:10,drift:10,watch:10,salon:12,approach:9,raid:12,barrel:14,
  meal:16,dream:18,challenge:14,rebound:12,launch:11,boat:14,horizon:8,
}
const theme=[[69,0,66,74,73,69],[64,0,69,76,0,73],[71,74,0,78,0,74],[67,0,71,69,0,0]]
const reply=[[74,0,69,66,0,64],[66,67,0,71,69,0],[64,67,71,76,0,73],[74,0,0,0,0,0]]
const waltz=[[69,74,78,0,73,74],[76,0,69,0,64,0],[67,71,74,78,76,74],[73,0,76,0,81,0]]
const wistful=[[66,0,0,69,71,0],[74,0,0,69,0,0],[67,0,64,71,0,0],[69,0,73,0,0,0]]
const dark=[[62,0,0,57,0,0],[58,0,0,65,0,0],[60,0,0,67,0,0],[64,0,0,61,0,0]]
const frequency=(midi:number)=>440*Math.pow(2,(midi-69)/12)

function arrange(id:string) {
  const end=lengths[id] || 12, events:Event[]=[]
  // Repeatable timing and timbre on a rewind.
  let seed=625
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function cue(at:number,length:number,voice:Voice,hz:number,gain:number,pan=0,to=hz,attack=.01){
    if(at>=end||length<=.01) return
    events.push({at,length,voice,hz,end:to,gain,pan,attack:Math.min(length*.47,attack)})
  }
  function music(start:number,stop:number,style:Style,chords:Chord[],rows:number[][],level=1){
    const step=(stop-start)/chords.length/6
    const dramatic=style==='storm', soft=style==='soft', dance=style==='dance', sneaky=style==='sneak'
    for(const [b,chord] of chords.entries()){
      const t=start+step*6*b
      const note=(i:number,n:number,l:number,kind:Voice,g:number,pan:number)=>{
        const pitch=frequency(n)
        cue(t+step*i,step*l,kind,pitch,g*level,pan,pitch,kind==='bow'?.155:kind==='reed'?.063:.005)
      }
      note(0,chord[0]-12,dramatic?5.8:soft?5:2.1,dramatic||soft?'bow':'lute',.078,-.13)
      if(!soft&&!dance)note(3,chord[2]-12,1.9,'lute',.043,-.19)
      if(dance){
        for(const i of [2,4])chord.forEach((v,j)=>note(i+j*.026,v+12,1.7,'lute',.024,.5))
      }else if(dramatic){
        note(0,chord[1],5.94,'bow',.034,.39)
        for(const i of [0,2.5,3,5])cue(t+i*step,.23,'drum',i===0?122:168,(i===0?.103:.052)*level,-.22,47,.003)
      }else{
        const indices=soft?[0,1.5,3,4.5]:sneaky?[1.5,4,5]:[0,1,2,3.5,4,5]
        for(const [j,i] of indices.entries())note(i,chord[[0,2,1,2,0,1][j]]+12,2.5,'lute',.026,.35)
        if(style==='sail'){
          cue(t,.3,'drum',137,.067*level,0,52,.003)
          cue(t+step*3,.115,'air',2220,.033*level,.34)
        }
      }
      const row=rows[b%rows.length]
      if(!row)continue
      for(let i=0;i<row.length;i++){
        if(!row[i])continue
        let n=1
        while(i+n<row.length&&!row[i+n])n++
        note(i,row[i],n*(sneaky?.84:.96),sneaky?'lute':dramatic?'bow':'reed',dramatic?.044:.047,-.22)
        if(!dramatic&&i===0&&b%2===0)note(i,row[i]+12,3.3,'bell',.011,.54)
      }
    }
  }
  const sea=!['meal','barrel','dream','salon','port'].includes(id)
  if(sea){
    for(let t=-1.9;t<end;t+=2.66+rand()*.9){
      cue(t,5.75,'air',455,.127,rand()-.5,180,2.1)
      cue(t+1.29,3.68,'air',1670,.039,rand()-.5,580,1.17)
    }
  } else cue(-.8,end+1.9,'air',360,.052,0,220,1.5)
  function wood(t:number,pan:number,strength=1){
    cue(t,.18,'drum',163,.157*strength,pan,79,.002)
    cue(t,.072,'air',1980,.117*strength,pan,405,.002)
    cue(t+.005,.136,'slide',355,.06*strength,pan,298,.003)
  }
  function swish(t:number,pan:number){
    cue(t,.47,'air',212,.23,pan,2820,.19)
    cue(t+.11,.47,'air',1760,.124,-pan,265,.17)
  }
  function gull(t:number,pan:number){
    cue(t,.25,'reed',750,.024,pan,1210,.09)
    cue(t+.173,.62,'reed',1197,.036,pan,585,.095)
    cue(t+.91,.34,'reed',1031,.023,pan,802,.078)
  }
  function cheer(t:number){
    cue(t,3.2,'air',1450,.20,0,750,.38)
    for(let i=0;i<22;i++){
      const a=t+rand()*1.34, f=147+rand()*170, p=rand()*1.86-.93
      cue(a,.82+rand()*.73,'reed',f,.014,p,f*(1.15+rand()*.91),.22)
      cue(a+.24,.06,'air',2050,.124,p,780,.004)
      cue(a+.49,.08,'air',2750,.092,p,1020,.004)
    }
  }
  switch(id){
    case 'port':
      music(.17,end,'soft',[Dm,Bb,F,C],[[62,0,0,0,0,0],[65,0,0,0,0,0],[69,0,0,72,0,0],[67,0,0,0,0,0]],.95)
      for(const t of [.22,3.24])for(const [i,f] of [216,432,546,645,963].entries())cue(t,4.25,'bell',f,.069/(i+1),-.41)
      cheer(.72*end);break
    case 'vortex':
      music(0,end,'storm',[Dm,Bb,C,A],dark,.84)
      for(let i=0;i<8;i++)cue(i*1.1,3.3,'air',205,.19,i%2?-.83:.83,1215,1.54)
      swish(8.42,.51);break
    case 'drift':
      music(.21,end,'soft',[D,G,Em,A],wistful,.76)
      gull(.61,.72);wood(5.2,-.18,.34);gull(6.7,-.4);break
    case 'watch':
      music(.21,end,'sneak',[Bm,Em,A,D],[[0,0,66,0,0,69],[71,67,0,0,0,0]],.78)
      for(let i=0;i<7;i++)cue(.25+i*.88,.69,'air',1570,.051,i%2?-.33:.29,455,.28)
      gull(7.21,-.5);break
    case 'salon':
      music(0,end*.68,'dance',[D,A,G,A],waltz,1.04)
      swish(end*.65,.72)
      wood(end*.68,.48,1.34)
      cue(end*.68,2.41,'air',440,.25,.48,61)
      for(const f of [73,110,155])cue(8.32,3.23,'bow',f,.048,.22,f*.983,.2)
      break
    case 'approach':case 'raid':case 'challenge':
      music(0,end,'storm',id==='raid'?[Bb,Am,Bb,A]:[Dm,Bb,C,A],dark,id==='raid'?1:.81)
      if(id==='approach')swish(end*.74,.66)
      if(id==='raid')for(const p of [.12,.24,.36])wood(end*p,.3,.81)
      if(id==='challenge')for(const p of [.14,.24,.34,.44])wood(end*p,-.1,.43)
      break
    case 'barrel':
      music(0,4.91,'sneak',[Em,A],[[0,0,0,62,0,66],[64,0,0,0,0,0]],.77)
      for(const p of [.16,.28,.36]){wood(p*end,0,.84);wood(p*end+.12,.13,.38)}
      swish(end*.4,-.23)
      cue(end*.42,.63,'air',2960,.39,0,440,.005)
      for(let i=0;i<15;i++)wood(end*.42+rand()**2*.96,rand()*1.8-.9,.2+rand()*.26)
      cue(end*.42,.42,'slide',185,.101,0,734,.044)
      wood(end*.50,0,1.26)
      cue(end*.52,1.2,'bell',786,.043,-.66)
      music(7.09,end,'sail',[D,A,Bm,G],theme,.96)
      break
    case 'meal':
      music(0,end,'sneak',[D,G,Em,A,D,G,Em,D],[...reply,...theme],.94)
      for(const t of [1.73,4.88,10.6,14.2]){
        cue(t,.43,'bell',1459,.025,-.32)
        cue(t+.09,.61,'bell',1243,.018,-.22)
        cue(t+.25,.13,'air',1670,.088,-.39,580)
      }
      break
    case 'dream':
      music(.08,end,'soft',[D,Bm,Em,A,D,G,A,D],[...wistful,...reply],.92)
      for(const f of [293.66,369.99,440])cue(7.14,3.56,'bow',f,.024,.18,f,1.14)
      break
    case 'rebound':
      music(.09,5,'storm',[Dm,A],dark,.86)
      swish(end*.406,.42);wood(end*.47,0,1.24)
      for(let i=0;i<7;i++)cue(end*.47+i*.12,.16,'slide',i%2?582:118,.105/(1+.53*i),-.22,i%2?134:520,.024)
      music(7.2,end,'sneak',[Em,A],[[0,71,0,0,67,0],[64,0,0,0,0,0]],.9)
      break
    case 'launch':
      music(0,4.72,'storm',[Dm,Bb,A],dark,.93)
      cue(3.21,2.47,'slide',131,.05,-.27,370,.95)
      swish(end*.5,-.51);wood(.53*end,.16,1.28)
      cue(.53*end,.8,'drum',125,.22,.1,37)
      cue(.53*end,.95,'air',1360,.37,.31,186)
      cue(.54*end,2.28,'slide',823,.064,.74,144,.29)
      music(6.92,end,'sail',[G,A,D],reply.slice(1),.87);break
    case 'boat':
      music(.08,end,'sail',[D,A,Bm,G,D,G,A,D],[...theme,...reply],.86)
      gull(1.47,-.79);gull(9.4,.64);break
    case 'horizon':
      music(.08,end-.71,'soft',[Em,G,A,D],reply,.84)
      cue(5.63,2.2,'bell',587,.053,.18)
      break
  }
  return events.sort((a,b)=>a.at-b.at)
}

const songs=new Map(Object.keys(lengths).map(id=>[id,arrange(id)]))
// The sparse pizzicato cues have much less sustained energy than the bowed
// arrangements. Balance these here, before the final fade to silence.
const trims:Record<string,number>={meal:2.22,watch:1.88,drift:1.32,boat:1.35,dream:1.23,horizon:1.24}

// A short lookahead is driven by the IWSDK clock. The audio graph never owns
// a second timer, so a pause, a chapter cut or a seek drops all queued notes.
function orchestra(ctx:AudioContext){
  const tone=(harmonics:number[])=>ctx.createPeriodicWave(
    new Float32Array(harmonics.length),Float32Array.from(harmonics))
  const waves={
    reed:tone([0,1,.166,.061,.099,.022,.009]),
    bow:tone([0,1,.44,.28,.13,.06,.053,.036]),
    lute:tone([0,1,.62,.268,.17,.061,.015]),
    bell:tone([0,1,.48,0,.1,0,.063,0,.039]),
    drum:tone([0,1,.106,.052]),slide:tone([0,1,.182]),
  }
  const hiss=ctx.createBuffer(1,24000*3,24000)
  const data=hiss.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1

  function track(id:string,position:number){
    const voices=new Set<AudioScheduledSourceNode>()
    const bus=ctx.createGain(),room=ctx.createGain()
    const anchor=ctx.currentTime+.019-position
    const delay=ctx.createDelay(.3)
    delay.delayTime.value=id==='salon'?.144:.098
    room.gain.value=id==='salon'?.22:.105
    const inputs=[-.66,-.28,0,.28,.66].map(pan=>{
      const input=ctx.createStereoPanner()
      input.pan.value=pan
      input.connect(bus)
      input.connect(delay)
      return input
    })
    delay.connect(room).connect(bus)
    bus.connect(ctx.destination)
    bus.gain.setValueAtTime(0,ctx.currentTime)
    bus.gain.linearRampToValueAtTime(trims[id]??1.08,ctx.currentTime+.045)
    if(id==='horizon'){
      const fade=Math.max(ctx.currentTime+.05,anchor+lengths[id]-1.2)
      bus.gain.setTargetAtTime(0,fade,.305)
    }
    const list=songs.get(id) || []
    let index=0,stopped=false
    function add(e:Event){
      const when=Math.max(ctx.currentTime+.001,anchor+e.at)
      const elapsed=when-(anchor+e.at),len=e.length-elapsed
      if(len<.026)return
      const attack=Math.max(.006,Math.min(len*.43,e.attack-elapsed))
      const gain=ctx.createGain()
      const sustained=e.voice==='reed'||e.voice==='bow'
      const decay=sustained?1:Math.exp(-(e.voice==='air'?1:4)*elapsed/e.length)
      gain.gain.setValueAtTime(0,when)
      gain.gain.linearRampToValueAtTime(e.gain*decay,when+attack)
      if(sustained)gain.gain.exponentialRampToValueAtTime(e.gain*.72,when+len*.72)
      gain.gain.exponentialRampToValueAtTime(.00001,when+len)
      gain.connect(inputs[Math.max(0,Math.min(4,Math.round(2+e.pan*2.7)))])
      let src:AudioScheduledSourceNode
      const pitch=e.hz*Math.pow(e.end/e.hz,elapsed/e.length)
      if(e.voice==='air'){
        const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
        noise.buffer=hiss;noise.loop=true;filter.type='lowpass'
        filter.Q.value=-2
        filter.frequency.setValueAtTime(pitch,when)
        filter.frequency.exponentialRampToValueAtTime(e.end,when+len)
        noise.connect(filter).connect(gain)
        noise.start(when,Math.random()*hiss.duration)
        src=noise
      }else{
        const osc=ctx.createOscillator()
        osc.setPeriodicWave(waves[e.voice])
        osc.frequency.setValueAtTime(pitch,when)
        osc.frequency.exponentialRampToValueAtTime(e.end,when+len)
        if(sustained&&len>.3){
          const vibrato=new Float32Array(40)
          for(let j=0;j<vibrato.length;j++)vibrato[j]=Math.min(1,j*.22)*5.5*Math.sin(j/39*len*31)
          osc.detune.setValueCurveAtTime(vibrato,when,len)
        }
        osc.connect(gain);osc.start(when);src=osc
      }
      voices.add(src)
      src.onended=()=>{
        voices.delete(src)
        if(stopped&&!voices.size)bus.disconnect()
      }
      src.stop(when+len+.01)
    }
    function schedule(position:number) {
      while(index<list.length&&list[index].at<position+.36)add(list[index++])
    }
    function stop(){
      stopped=true
      const now=ctx.currentTime
      if(typeof bus.gain.cancelAndHoldAtTime==='function')bus.gain.cancelAndHoldAtTime(now)
      else bus.gain.cancelScheduledValues(now)
      bus.gain.setTargetAtTime(0,now,.009)
      for(const src of voices)src.stop(now+.065)
      if(!voices.size)bus.disconnect()
    }
    return {id,schedule,stop,anchor}
  }
  return track
}

export function createScore(){
  let ctx:AudioContext | undefined
  let factory:ReturnType<typeof orchestra> | undefined
  let live:ReturnType<ReturnType<typeof orchestra>> | undefined
  let enabled=false, last=-1
  function stop(){
    live?.stop()
    live=undefined
    last=-1
  }
  function enable(on:boolean){
    enabled=on
    if(!on){stop();return}
    if(typeof AudioContext==='undefined')return
    if(!ctx){
      ctx=new AudioContext()
      factory=orchestra(ctx)
    }
    if(ctx.state!=='running')void ctx.resume().catch(()=>{})
  }
  function update(shot:string,progress:number,seconds:number,playing:boolean){
    if(!playing||!enabled||!ctx||!factory||!songs.has(shot)){if(live)stop();return}
    const t=Number.isFinite(seconds)?Math.max(0,seconds):progress*lengths[shot]
    if(!Number.isFinite(t))return
    if(!live||shot!==live.id||t<last-.015||Math.abs(ctx.currentTime-live.anchor-t)>.18){
      stop()
      live=factory(shot,t)
    }
    live.schedule(t)
    last=t
  }
  return {enable,update}
}
