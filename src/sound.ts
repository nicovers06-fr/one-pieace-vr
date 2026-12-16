import type { Camera } from 'three'

// Matières sonores originales. Les impacts sont synthétisés une seule fois,
// puis joués depuis leur position sur le pont, même en caméra libre.
function makeSounds(ctx: AudioContext) {
  let seed = 19377
  function noise() {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    return seed / 2147483648
  }
  const sin = (cycles: number) => Math.sin(2 * Math.PI * cycles)
  const decay = (rate: number, t: number) => Math.exp(-rate * t)
  const rate = 24000
  function mono(seconds: number, sample: (t: number) => number) {
    const b = ctx.createBuffer(1, Math.ceil(seconds * rate), rate)
    const data = b.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = sample(i / rate) * Math.min(1, i / 24, (data.length - i) / 300)
    }
    return b
  }

  // Quelques modes inharmoniques donnent du corps au bois et au métal.
  const knock = mono(.44, t => .55 * sin(168*t) * decay(15,t)
    + .36 * sin(341*t) * decay(27,t) + .2 * sin(633*t) * decay(48,t)
    + .35 * noise() * decay(112,t))
  let body = 0
  const step = mono(.48, t => {
    body += .11 * (noise() - body)
    return 1.6 * body * decay(16,t) + .48 * sin(73*t + 1.3*(1-decay(42,t))) * decay(19,t)
      + .16 * sin(193*t) * decay(32,t) + .16 * noise() * decay(66,t)
  })
  const split = mono(.55, t => {
    body += .21 * (noise() - body)
    const cracks = Math.pow(.5 + .5 * sin(38*t + .4*sin(13*t)), 5)
    return (.3 * noise() + 1.15 * body) * (1 + cracks) * decay(12,t)
      + .44 * sin(92*t + 2.4*(1-decay(46,t))) * decay(11,t)
  })
  const ring = mono(.84, t => .45 * sin(581*t) * decay(7,t) + .22 * sin(1017*t) * decay(9,t)
    + .18 * sin(1648*t) * decay(12,t) + .24 * sin(2370*t) * decay(31,t)
    + .32 * noise() * decay(59,t))
  const swish = mono(.42, t => {
    body += (.035 + .3 * t) * (noise() - body)
    return body * Math.sin(Math.PI * t / .42) ** 2
  })
  let phase = 0
  const creak = mono(.98, t => {
    phase += (154 + 25*sin(.92*t) + 4*sin(14*t) + 16*noise()) / rate
    const strain = (.48 + .52*sin(17*t + .44*sin(3*t))) ** 2
    return (.27 * sin(phase) + .2 * sin(2.07*phase) + .1*noise())
      * (strain + .26) * Math.sin(Math.PI*t) ** 2
  })
  const gull = mono(.86, t => {
    phase += (865 + 415*sin(.72*t + .025) + 20*sin(9*t) + 25*noise()) / rate
    return (.45 * sin(phase) + .15 * sin(2*phase) + .05*sin(3*phase))
      * Math.min(1, t*9) * (1 - t/.86) ** 1.4
  })
  return { knock, step, split, ring, swish, creak, gull }
}

type Cue = [time: number, sound: keyof ReturnType<typeof makeSounds>, gain: number,
  pitch: number, x: number, y: number, z: number]

const cues: Cue[] = [
  [.08,'creak',.16,1.15,-3,2,-1],
  [.6,'knock',.42,.90,0,.8,0], [1.45,'knock',.48,1.05,.2,.9,0],
  [2.45,'knock',.55,.88,-.2,1,0], [2.58,'knock',.24,1.3,0,.7,0],
  [2.9,'swish',.63,1.02,0,1.5,0],
  [3,'split',.65,1,0,.85,0], [3.04,'knock',.42,.72,0,.9,0],
  [3.13,'split',.2,1.8,-.7,1.25,0], [3.18,'split',.19,1.35,.8,1,0],
  [3.65,'step',.59,1.1,0,0,0], [3.7,'step',.35,1.22,-.16,0,0],
  [3.74,'knock',.25,1.6,-1.45,0,1], [3.79,'ring',.14,.91,1.3,0,1.4],
  [3.85,'knock',.36,.74,-.84,0,-1], [3.93,'ring',.12,1.16,-1.6,0,-.8],
  [4.02,'knock',.15,1.8,1.5,0,-.3], [4.08,'ring',.06,.92,1.6,0,1.7],
  [4.15,'knock',.1,1.58,-1.2,0,.9], [4.23,'ring',.035,1.14,-1.85,0,-1.1],
  [5.1,'creak',.13,.91,4,0,1], [6.24,'gull',.26,.98,-7,6,-9],
  [6.97,'gull',.16,1.13,-4,7,-10],
  [9.55,'step',.59,.78,2.4,0,-.42], [10.15,'step',.64,.72,1.8,0,-.1],
  [10.21,'creak',.18,1.2,2,0,-.1], [13.88,'swish',.28,1.48,.5,1.55,0],
  [14.21,'swish',.19,1.74,.23,1.56,0], [15.55,'gull',.18,.92,11,7,-5],
  [16.2,'creak',.15,.84,-4,2,1],
]

// Le ressac tourne en stéréo. Les modulations lentes du vent et des vagues
// ont des périodes différentes pour éviter une boucle perceptible.
function surf(ctx: AudioContext, target: AudioNode) {
  const b = ctx.createBuffer(2, 24000 * 6, 24000)
  for (let c = 0; c < 2; c++) {
    const data = b.getChannelData(c)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const waves = ctx.createBufferSource()
  waves.buffer = b
  waves.loop = true
  function modulate(param: AudioParam, hz: number, depth: number) {
    const osc = ctx.createOscillator(), scale = ctx.createGain()
    osc.frequency.value = hz
    scale.gain.value = depth
    osc.connect(scale).connect(param)
    osc.start()
  }
  const swell = ctx.createBiquadFilter(), level = ctx.createGain()
  swell.type = 'lowpass'
  swell.Q.value = -3
  swell.frequency.value = 415
  modulate(swell.frequency, .165, 215)
  modulate(swell.frequency, .073, 95)
  level.gain.value = .105
  modulate(level.gain, .141, .033)
  waves.connect(swell).connect(level).connect(target)
  const foam = ctx.createBiquadFilter(), wind = ctx.createGain()
  foam.type = 'bandpass'
  foam.frequency.value = 1350
  foam.Q.value = .48
  wind.gain.value = .019
  modulate(wind.gain, .167, .011)
  modulate(wind.gain, .064, .006)
  waves.connect(foam).connect(wind).connect(target)
  waves.start()
}

export function createSound() {
  let ctx: AudioContext | undefined
  let master: GainNode, effects: ReturnType<typeof makeSounds>
  let enabled = false, running = false, previous = 0
  let timer: number | undefined
  const active = new Map<AudioBufferSourceNode, GainNode>()
  function stopEffects() {
    if (!ctx) return
    const now = ctx.currentTime
    active.forEach((g, src) => {
      g.gain.setTargetAtTime(0, now, .006)
      src.stop(now + .04)
    })
    active.clear()
  }
  function play([, name, volume, pitch, x, y, z]: Cue) {
    if (!ctx) return
    const src = ctx.createBufferSource(), gain = ctx.createGain()
    src.buffer = effects[name]
    src.playbackRate.value = pitch
    gain.gain.value = volume
    const pan = ctx.createPanner()
    pan.refDistance = 2.4
    pan.rolloffFactor = .63
    pan.positionX.value = x
    pan.positionY.value = y
    pan.positionZ.value = z
    src.connect(gain).connect(pan).connect(master)
    active.set(src, gain)
    src.onended = () => { active.delete(src); pan.disconnect() }
    src.start()
  }

  function enable(on: boolean) {
    if (on && !ctx && typeof AudioContext !== 'undefined') {
      ctx = new AudioContext()
      effects = makeSounds(ctx)
      master = ctx.createGain()
      master.gain.value = 0
      master.connect(ctx.destination)
      surf(ctx, master)
    }
    if (!ctx) return
    enabled = on
    window.clearTimeout(timer)
    if (on) {
      void ctx.resume()
      master.gain.setTargetAtTime(.75, ctx.currentTime, .036)
    } else {
      stopEffects()
      running = false
      master.gain.setTargetAtTime(0, ctx.currentTime, .012)
      timer = window.setTimeout(() => { void ctx?.suspend() }, 100)
    }
  }

  function update(time: number, playing: boolean, camera: Camera) {
    const start = previous
    previous = time
    if (!enabled || !ctx) return
    if (playing !== running) {
      running = playing
      if (!playing) stopEffects()
    }
    if (!playing) return
    // Les axes locaux -Z et +Y de la caméra incluent l'orientation du casque.
    camera.updateWorldMatrix(true, false)
    const e = camera.matrixWorld.elements, ear = ctx.listener
    ear.positionX.value = e[12]; ear.positionY.value = e[13]; ear.positionZ.value = e[14]
    ear.forwardX.value = -e[8]; ear.forwardY.value = -e[9]; ear.forwardZ.value = -e[10]
    ear.upX.value = e[4]; ear.upY.value = e[5]; ear.upZ.value = e[6]
    if (time < start || time - start > .25) {
      stopEffects()
      return
    }
    for (const cue of cues) if (cue[0] > start && cue[0] <= time) play(cue)
  }

  function dispose() {
    window.clearTimeout(timer)
    enabled = running = false
    active.clear()
    void ctx?.close()
    ctx = undefined
  }
  return { enable, update, dispose }
}
