import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const rad = Math.PI / 180
const { sin, cos, sqrt, min, max } = Math
const vec = () => new THREE.Vector3()
const quat = () => new THREE.Quaternion()
const axisX = new THREE.Vector3(1, 0, 0)

function phase(t: number, start: number, stop: number) {
  return Math.max(0, Math.min(1, (t - start) / (stop - start)))
}

function ease(f: number) {
  return f * f * (3 - 2 * f)
}

// Absolute time, including on reverse seeks. Each curve owns its output buffer.
function curve(...keys: number[][]) {
  const values = keys[0].slice(1)
  return (t: number) => {
    let i = 1
    while (i < keys.length - 1 && t > keys[i][0]) i++
    const a = keys[i-1], b = keys[i]
    const u = ease(phase(t, a[0], b[0]))
    for (let k = 0; k < values.length; k++) values[k] = a[k+1] + (b[k+1] - a[k+1]) * u
    return values
  }
}

function shadowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(.35, 'rgba(255,255,255,.7)')
  gradient.addColorStop(.73, 'rgba(255,255,255,.13)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,128,128)
  return new THREE.CanvasTexture(canvas)
}

// Store rest-space offsets once. All three armatures have different local axes.
function joint(root: THREE.Group, name: string) {
  const bone = root.getObjectByName(name) as THREE.Bone
  if (!bone?.isBone) throw new Error('Os absent · ' + name)
  const rest = bone.getWorldQuaternion(quat())
  const inverse = bone.parent!.getWorldQuaternion(quat()).invert()
  const origin = bone.getWorldPosition(vec())
  const tmp = quat()
  function apply(rotation: THREE.Quaternion, parentDelta?: THREE.Quaternion) {
    bone.quaternion.copy(inverse)
    if (parentDelta) bone.quaternion.multiply(tmp.copy(parentDelta).invert())
    bone.quaternion.multiply(rotation).multiply(rest)
  }
  return { bone, origin, apply }
}

function torso(model: THREE.Group) {
  const spine = joint(model,'Spine'), chest = joint(model,'Chest')
  const neck = joint(model,'Neck'), head = joint(model,'Head')
  const rotation = quat(), euler = new THREE.Euler(0,0,0,'YXZ')
  // Gaze (yaw, pitch, roll), spine (yaw, pitch, roll), knee dip and weight shift.
  return (s: number[], time: number) => {
    const [look, pitch, tilt, turn, lean, roll] = s
    const breath = sin(time * 3.1)
    const twist = (bone: typeof spine, yaw: number, x: number, z: number, weight: number) => {
      const r = weight * rad
      bone.apply(rotation.setFromEuler(euler.set(x*r, yaw*r, z*r)))
    }
    twist(spine, turn, lean, roll, .55)
    twist(chest, turn, lean + 1.7 * breath, roll + .8 * cos(time*2.7), .45)
    twist(neck, look, pitch, tilt, .4)
    twist(head, look + 1.4 * cos(time*3.4), pitch - breath, tilt, .6)
  }
}

function arm(model: THREE.Group, side: 'Left'|'Right') {
  const sign = side === 'Left' ? 1 : -1
  const upper = joint(model,side+'UpperArm'), lower = joint(model,side+'LowerArm')
  const hand = joint(model,side+'Hand')
  const origin = vec().subVectors(lower.origin,upper.origin).normalize()
  const fore = vec().subVectors(hand.origin,lower.origin).normalize()
  const elbow = vec(), wrist = vec(), from = vec()
  const a = quat(), b = quat(), roll = quat(), handTurn = quat()
  const fingers = ['Index','Middle','Ring','Little'].flatMap((f,i) =>
    ['Proximal','Intermediate','Distal'].map((part,k) => {
      const finger = model.getObjectByName(side + f + part)
      if (!finger) return null
      return { finger, bind: finger.quaternion.clone(), angle: (.55 + .07*i) * [1,1.3,.8][k] }
    })).filter(f => f !== null)

  function vector(v: THREE.Vector3, angle: number, depth: number) {
    v.set(sign*cos(angle*rad)*cos(depth*rad),sin(angle*rad)*cos(depth*rad),sin(depth*rad))
  }
  // Arm and forearm direction in the chest plane, forward swing, palm roll and grip.
  return (angles: number[], time: number, wave = 0) => {
    const [elevation, swing, bend, reach, palm, grip] = angles
    vector(elbow, elevation + 1.25*sin(2.4*time+sign), swing+1.6*cos(1.9*time))
    vector(wrist, bend + wave + 1.4*cos(2.8*time), reach)
    a.setFromUnitVectors(origin,elbow)
    b.setFromUnitVectors(from.copy(fore).applyQuaternion(a),wrist).multiply(a)
    upper.apply(a)
    roll.setFromAxisAngle(wrist, sign * palm * rad * .67)
    b.premultiply(roll)
    lower.apply(b,a)
    handTurn.setFromAxisAngle(wrist,sign * palm * rad * .33).multiply(b)
    hand.apply(handTurn,b)
    for (const {finger,bind,angle} of fingers) {
      finger.quaternion.copy(bind).multiply(roll.setFromAxisAngle(axisX,grip*angle))
    }
  }
}

function leg(model: THREE.Group, side: 'Left'|'Right', ground: THREE.Group, tex: THREE.Texture, scale: number) {
  const sign = side === 'Left' ? 1 : -1
  const upper = joint(model,side+'UpperLeg'), lower = joint(model,side+'LowerLeg')
  const foot = joint(model,side+'Foot')
  const u = vec().subVectors(lower.origin,upper.origin), v = vec().subVectors(foot.origin,lower.origin)
  const thigh = u.length(), shin = v.length()
  u.normalize()
  v.normalize()
  const target = vec(), dir = vec(), knee = vec(), pole = vec(), temp = vec()
  const qa = quat(), qb = quat(), qc = quat()
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(.48,.58), new THREE.MeshBasicMaterial({
    map: tex, depthWrite:false, color:0x421f23, transparent:true,
  }))
  shadow.rotation.x = -Math.PI/2
  ground.add(shadow)
  // Two-bone leg IK keeps the planted shoe steady even when the pelvis shifts.
  return (shift: number, dip: number, lift: number, advance: number, spread: number, jump: number) => {
    target.copy(foot.origin)
    target.x += sign * spread / scale
    target.y += lift / scale
    target.z += advance / scale
    shadow.position.set(target.x*scale,.009,target.z*scale+.04)
    shadow.material.opacity = .46 * Math.exp(-10*max(0,lift + jump))
    dir.copy(target).sub(upper.origin)
    dir.x -= shift/scale
    dir.y += dip/scale
    const d = min(thigh + shin - .00005, dir.length())
    dir.normalize()
    pole.set(sign*.2, 0, 1)
    pole.addScaledVector(dir,-pole.dot(dir)).normalize()
    const projected = (thigh*thigh - shin*shin + d*d)/(2*d)
    knee.copy(dir).multiplyScalar(projected).addScaledVector(pole,sqrt(max(0,thigh*thigh - projected*projected)))
    qa.setFromUnitVectors(u, temp.copy(knee).normalize())
    qb.setFromUnitVectors(v, temp.copy(dir).multiplyScalar(d).sub(knee).normalize())
    qc.setFromAxisAngle(axisX, min(lift*2.3,.52))
    upper.apply(qa)
    lower.apply(qb,qa)
    foot.apply(qc,qb)
  }
}

function rig(model: THREE.Group, name: string, height: number, tex: THREE.Texture) {
  const scale = height / new THREE.Box3().setFromObject(model).max.y
  const root = new THREE.Group()
  root.name = name
  const hips = joint(model,'Hips').bone
  const bind = hips.position.clone()
  const body = torso(model)
  const left = arm(model,'Left'), right = arm(model,'Right')
  const leftLeg = leg(model,'Left',root,tex,scale), rightLeg = leg(model,'Right',root,tex,scale)
  model.scale.setScalar(scale)
  model.traverse(o => {
    if (o instanceof THREE.SkinnedMesh) {
      o.castShadow = true
      o.receiveShadow = true
      o.frustumCulled = false
    }
  })
  root.add(model)
  function pose(t: number, x: number, z: number, heading: number, s: number[], l: number[], r: number[],
      jump=0, leftLift=0, rightLift=0, leftStep=0, rightStep=0, spread=0, wave=0) {
    root.position.set(x,0,z)
    root.rotation.y = heading*rad
    model.position.y = jump + .006
    const dip = s[6] + .003 * sin(t*2.8)
    const shift = s[7] + .007 * sin(t*2.3)
    hips.position.copy(bind)
    hips.position.x += shift/scale
    hips.position.y -= dip/scale
    leftLeg(shift,dip,leftLift,leftStep,spread,jump)
    rightLeg(shift,dip,rightLift,rightStep,spread,jump)
    body(s,t)
    left(l,t)
    right(r,t,wave)
  }
  return {root,pose}
}

type Rig = ReturnType<typeof rig>
const down = [-77,-6,-93,19,-6,.43]
const open = [-60,3,-97,42,-25,.25]
const stretch = [58,8,79,6,-75,.87]
const greet = [24,14,92,9,-92,.02]
const ask = [-61,-4,-181,62,-55,.15]

function luffy(actor: Rig) {
  const body = curve(
    [3,0,-12,1,1,32,1,.41,0], [3.22,-7,-13,3,-4,-5,2,.07,.01],
    [3.34,3,-11,-4,1,-6,-3,.03,0], [3.63,3,7,-3,1,4,0,.03,0],
    [3.76,3,9,-2,-3,28,2,.24,0], [4.1,-3,-5,4,-2,-4,-3,.02,.02],
    [4.48,-7,-12,5,-4,-6,-4,.035,.02], [5.36,5,-14,-4,5,-5,5,.03,-.03],
    [5.96,-7,4,3,-3,2,2,.04,0], [6.38,-47,7,-7,-22,5,4,.055,-.055],
    [7.05,-50,4,3,-21,6,3,.042,-.067], [7.45,-44,-1,8,-17,1,3,.029,-.055],
    [7.74,-47,11,5,-17,5,3,.065,-.047], [8.14,-48,5,1,-18,4,0,.04,-.05],
    [8.84,-43,3,-4,-17,2,1,.045,-.04], [9.18,7,-3,0,-7,-2,-2,.026,0],
    [9.47,45,-11,6,18,-2,-3,.036,.023], [10.33,46,-7,4,23,-4,0,.041,.045],
    [11.4,45,-4,-4,21,-4,0,.036,.04], [12.1,41,6,-6,20,3,-1,.052,.04],
    [12.57,45,-7,3,18,-4,1,.034,.05], [13.32,39,-7,4,16,-3,1,.03,.046],
    [13.92,9,-1,-4,1,5,2,.064,.019], [14.3,1,-6,-6,-6,-2,-5,.018,-.042],
    [15.63,0,-2,-2,-3,-1,-3,.029,-.044], [16.2,9,3,3,1,3,-1,.052,.014],
    [16.82,21,-4,6,6,-4,1,.025,.048], [17.96,15,-3,2,5,-3,2,.034,.041],
  )
  const left = curve(
    [3,-74,25,-144,54,-22,.8],[3.23,...stretch],[3.51,55,7,67,13,-70,.92],
    [3.78,-28,-14,-42,6,-25,.48],[4.19,...stretch],[4.7,66,2,74,7,-57,.9],
    [5.3,48,1,81,1,-75,.8],[5.74,-8,-6,-18,12,-30,.25],[6.26,...down],
    [7.02,...down],[7.56,-43,-3,-137,24,21,.88],[8.47,-42,-3,-137,24,21,.9],
    [9.39,...open],[10.61,...down],[13.46,...down],[14.4,-42,-3,-137,24,21,.9],
    [15.94,-43,-3,-137,24,21,.9],[16.77,...down],[18,...down],
  )
  const right = curve(
    [3,-74,25,-144,54,-22,.8],[3.18,7,-14,18,-20,-55,.76],
    [3.31,55,-10,72,-12,-75,.87],[3.59,51,2,71,7,-66,.88],
    [3.8,-19,-12,-30,10,-10,.6],[4.15,53,4,81,5,-67,.9],[5.33,68,4,83,4,-76,.9],
    [5.8,-10,-4,-17,8,-30,.26],[6.4,...open],[6.95,...open],[7.54,...ask],
    [8.31,-58,7,-167,62,-54,.12],[9.1,...down],[11.52,...down],
    [12.06,-53,8,-209,26,-32,.68],[13.2,-50,9,-214,22,-31,.65],
    [13.7,...open],[14.2,...greet],[15.87,...greet],[16.32,...open],
    [16.84,-54,8,-207,25,-25,.75],[18,-53,9,-209,26,-27,.76],
  )
  return (t: number) => {
    actor.root.visible = t >= 3
    if (!actor.root.visible) t = 3
    const f = phase(t,3.045,3.65)
    const jump = 4*f*(1-f)
    const wave = 17*sin((t-14.2)*11) * ease(phase(t,14,14.4)) * (1-ease(phase(t,15.42,15.99)))
    actor.pose(t,0,0,0,body(t),left(t),right(t), .49*jump, .16*jump,.028*jump,-.1*jump,.033,.016,wave)
  }
}

function koby(actor: Rig) {
  const shy = [-83,17,-191,52,-18,.57]
  const recoil = [-38,7,-251,23,-85,.13]
  const body = curve(
    [0,19,15,7,9,7,-4,.022,0], [.65,19,9,4,8,7,-2,.025,.02],
    [1,28,-19,-6,9,0,1,.015,-.015], [1.46,30,-12,-4,9,0,0,.02,0],
    [1.79,22,10,9,10,11,-4,.035,.02], [2.91,23,11,5,11,21,-5,.063,.029],
    [3.1,19,-3,-5,9,-4,3,.04,0], [3.31,18,-22,-12,7,-12,7,.044,-.02],
    [3.54,16,-14,-4,7,-2,3,.102,0], [3.88,17,-11,-1,7,-5,1,.032,-.023],
    [4.6,18,-9,4,6,-5,0,.024,-.023], [5.4,22,18,4,7,4,1,.042,.016],
    [5.94,19,-7,4,7,2,1,.016,.018], [6.43,18,-9,2,8,2,1,.019,.01],
    [6.95,21,-12,-7,11,4,-2,.027,.02], [7.54,22,-9,-9,10,4,-2,.019,.018],
    [8.24,21,-10,5,8,2,-1,.026,.015], [8.88,23,-6,0,8,1,1,.022,.005],
    [9.18,30,-21,-4,8,-2,3,.017,-.02],[10.23,31,-12,-4,9,-4,4,.065,-.026],
    [11.69,30,-14,-5,8,-4,6,.067,-.026],[12.33,19,-8,6,6,-2,2,.046,-.016],
    [13.95,17,-8,3,7,-1,0,.025,0],[14.5,6,-15,6,4,-2,0,.015,0],
    [15.44,17,-8,6,6,-1,2,.019,.01],[16.27,29,-18,-3,8,-2,0,.025,0],
    [16.97,16,-10,1,7,1,1,.027,.016],[18,17,-8,1,7,1,2,.025,.012],
  )
  const left = curve(
    [0,...open],[1,...shy],[1.69,...shy],[2.84,-53,33,-99,52,-24,.06],
    [3.03,-54,36,-113,61,-22,.06],[3.17,-53,18,-200,57,-56,.15],[3.32,...recoil],[3.84,-51,-7,-233,33,-73,.25],
    [4.36,...shy],[6.21,...shy],[6.73,...ask],[7.28,-67,-1,-190,66,-61,.09],
    [8.6,...open],[9.2,...shy],[12.37,...shy],[13.93,...open],[16.41,...open],[17.22,...shy],
  )
  const right = curve(
    [0,...down],[1.2,...open],[1.72,...open],[2.86,-69,-14,-81,1,-8,.42],
    [3.12,-61,18,-160,65,-32,.3],[3.36,-34,3,-237,36,-77,.04],[3.67,...recoil],[4.62,...shy],[6.12,...shy],
    [6.6,...ask],[7.12,-61,-2,-175,51,-35,.12],[7.86,...down],
    [8.81,...down],[9.31,...shy],[12.54,...shy],[13.84,...down],[17.7,...down],
  )
  return (t: number) => {
    const f = phase(t,3.09,3.49)
    const hop = 4*f*(1-f)
    actor.pose(t + .73, -1.85-.24*f, -.3-.11*f, 40, body(t), left(t),right(t), .16*hop,.09*hop,.02*hop,.02,-.022,.012)
  }
}

function alvida(actor: Rig) {
  const rest = [-36,22,-60,36,-20,.38]
  const belt = [-26,34,-112,60,-16,.68]
  const stop = [-23,35,-20,68,-52,.15]
  const body = curve(
    [0,-15,14,-3,-5,4,0,.013,.012],[1.05,-22,13,1,-8,5,1,.017,.024],
    [1.66,-13,15,4,-6,4,1,.013,.024],[2.54,-14,19,3,-6,5,2,.016,.025],
    [3.02,-15,18,3,-6,6,2,.021,.027],[3.31,-13,-5,-4,-3,-7,-4,.028,.043],
    [3.73,-14,10,-3,-4,-2,-2,.029,.035],[4.58,-13,11,1,-5,1,0,.013,.028],
    [5.43,-11,15,3,-5,3,1,.021,.02],[6.26,-18,8,-3,-6,1,1,.016,-.016],
    [7.97,-14,11,-4,-7,3,1,.021,-.021],[8.65,-13,3,2,-6,-2,0,.016,.016],
    [8.99,-14,13,1,-8,7,3,.045,-.032],[9.29,-15,6,3,-3,5,2,.026,-.036],
    [9.61,-16,11,3,-5,7,1,.047,.006],[9.93,-18,8,1,-9,4,-2,.019,.035],
    [10.22,-18,11,3,-11,6,-2,.042,.026],[10.75,-19,7,4,-11,1,-1,.019,.014],
    [11.13,-17,9,1,-9,9,2,.031,-.018],[11.65,-16,8,0,-8,6,2,.027,-.023],
    [12.78,-17,6,-5,-6,2,0,.02,-.006],[13.93,-17,9,-2,-6,2,1,.015,.018],
    [14.43,-17,4,2,-5,-4,-1,.026,.034],[15.35,-18,9,-3,-6,0,-2,.024,.031],
    [16.1,-19,8,-1,-7,1,-1,.02,.018],[16.83,-17,14,4,-7,4,1,.028,.014],
    [17.96,-18,9,1,-7,2,1,.022,.01],
  )
  const left = curve(
    [0,...belt],[2.87,...belt],[3.42,-27,6,-10,35,-52,.22],[4.6,...rest],
    [6.21,...belt],[8.75,...belt],[9.49,-29,9,-45,15,-8,.5],[10.08,-32,19,-64,40,-12,.34],
    [10.86,...belt],[14.15,...belt],[15.32,...rest],[17.65,...belt],
  )
  const right = curve(
    [0,...rest],[1.93,...rest],[2.89,-31,22,-64,42,-27,.32],[3.34,-15,9,7,53,-63,.2],
    [4.83,...rest],[6.92,...rest],[8.69,-22,22,-233,66,-40,.75],
    [9.11,...stop],[9.76,...rest],[10.52,-24,19,-88,59,-30,.65],
    [11.12,-12,31,-12,64,-40,.14],[11.91,...stop],[12.98,...rest],
    [14.62,...rest],[15.43,...belt],[17.86,...belt],
  )
  return (t: number) => {
    const l = phase(t,8.98,9.55), r = phase(t,9.59,10.15)
    const stride = .42
    const d = stride * ease(phase(t,8.98,10.15))
    const yaw = -39
    const gesture = body(t)
    gesture[1] += 10 // The captain’s neutral chin tilts upward.
    actor.pose(t+1.37,2.1+d*sin(yaw*rad),-.75+d*cos(yaw*rad),yaw,gesture,left(t),right(t),
      0, .107*sin(l*Math.PI), .10*sin(r*Math.PI), stride*ease(l)-d, stride*ease(r)-d,.026)
  }
}

export async function createActors() {
  const loader = new GLTFLoader()
  const group = new THREE.Group()
  group.name = 'Personnages'
  const shadows = shadowTexture()
  const load = async (id: string, name: string, height: number) => {
    const embedded=document.getElementById('glb-'+id)
    const {scene}=embedded?.textContent
      ? await loader.parseAsync(Uint8Array.from(atob(embedded.textContent),c=>c.charCodeAt(0)).buffer,'')
      : await loader.loadAsync('./models/' + id + '.glb')
    embedded?.remove()
    return rig(scene,name,height,shadows)
  }
  const [luffyRig, kobyRig, alvidaRig] = await Promise.all([
    load('luffy','Luffy',1.74), load('koby','Koby',1.45), load('alvida-v3','Alvida',2.42),
  ])
  group.add(luffyRig.root,kobyRig.root,alvidaRig.root)
  const cues = [luffy(luffyRig), koby(kobyRig), alvida(alvidaRig)]
  const update = (t: number) => { for (const cue of cues) cue(t) }
  update(0)
  return {group,update}
}
