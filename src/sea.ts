import * as THREE from 'three'

const waterY = -3.30
const tau = Math.PI * 2

// Même paysage à chaque ouverture et à chaque reprise de la scène.
function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Peinture panoramique procédurale. Les lobes des nuages partagent une
// silhouette, avec des ombres colorées et des liserés du côté du soleil.
function makeClouds() {
  const rand = randomSource(407)
  const w = 4096, h = 960, pad = 480
  // Les formes débordant à chaque extrémité sont reportées de l'autre
  // côté du panorama pour assurer un raccord continu sur 360°.
  const layer = document.createElement('canvas')
  layer.width = w + pad * 2
  layer.height = h
  const ctx = layer.getContext('2d', {willReadFrequently:true})!
  ctx.translate(pad,0)

  function wisp(x: number, y: number, width: number, height: number, tint: string) {
    ctx.fillStyle = tint
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + width * .42, y - .3 * height, x + width * .47, y - 1.7 * height, x + width, y - .7 * height)
    ctx.quadraticCurveTo(x + .83 * width, y - .89 * height, x + .62 * width, y - .12 * height)
    ctx.quadraticCurveTo(x + .42 * width, y + height * .38, x, y)
    ctx.fill()
  }

  function bank(cx: number, base: number, scale: number, top: number, distant = false) {
    ctx.save()
    ctx.translate(cx, base)
    ctx.scale(scale, scale)
    const lobes: [number, number, number, number][] = []
    const peak = (rand() - .5) * 62
    const lobe = (x: number, y: number, a: number, b: number) => lobes.push([x, y, a, b])
    lobe(0, -5, 96, 7)
    for (let k = 0; k < 18; k++) {
      const x = (k - 8.5) * 10 + rand() * 5
      const lift = top * Math.max(.16, 1 - Math.abs(x - peak) / 85) ** 1.6
      const r = 5 + lift * (.17 + rand() * .28)
      const y = -lift * (.54 + rand() * .27)
      lobe(x, y * .50 - 4, r + 2, -y * .54 + 4)
      lobe(x, y, r, r * (.77 + .25 * rand()))
      for (let j = 0; j < 5; j++) {
        const a = rand() * tau
        const s = r * (.22 + rand() * .27)
        lobe(x + Math.sin(a) * r * .8, y + Math.cos(a) * r * .7, s * 1.2, s)
      }
    }
    function contour() {
      ctx.beginPath()
      for (const [x, y, a, b] of lobes) {
        ctx.moveTo(x + a, y)
        ctx.ellipse(x, y, a, b, 0, 0, tau)
      }
    }
    ctx.save()
    contour()
    ctx.clip()
    const shade = ctx.createLinearGradient(0, -top, 0, 1)
    shade.addColorStop(0, '#ffffff')
    shade.addColorStop(.51, distant ? '#f5ffff' : '#f9fdff')
    shade.addColorStop(.95, distant ? '#bde8fc' : '#aed6f9')
    ctx.fillStyle = shade
    ctx.fillRect(-180, -top*2, 360, top*3)
    // Quelques volutes ombrées sous les bords inférieurs.
    for (const [x, y, a, b] of lobes) {
      if (a < 6 || y > -6 || b < 6) continue
      ctx.fillStyle = distant ? '#cceeff' : (y < -top*.45 ? '#e5f4ff' : '#b8dbfb')
      ctx.beginPath()
      ctx.moveTo(x - a, y + .14 * b)
      ctx.bezierCurveTo(x - .86 * a, y + .96 * b, x + .68 * a, y + 1.17 * b, x + a, y)
      ctx.bezierCurveTo(x + .59 * a, y + .63 * b, x - .69 * a, y + .47 * b, x - a, y + .14 * b)
      ctx.fill()
    }
    for (let i = 0; i < 16; i++) {
      wisp(-96 + rand() * 141, 2 - rand() * 14, 14 + rand() * 64, 1 + rand() * 4,
        rand() < .5 ? '#ffffff73' : '#95cbef80')
    }
    ctx.restore()
    for (let i = 0; i < 11; i++) {
      wisp(-136 + rand() * 199, 6 - rand() * 21, 20 + rand() * 80, 1 + rand() * 3, '#ecfaffc4')
    }
    ctx.restore()
  }

  // Filaments d'altitude, puis cumuliformes proches et bancs à l'horizon.
  for (let n = 0; n < 23; n++) {
    const x = rand()*w, y = 124 + rand()*620, size = 100 + rand()*300
    for (let i = 0; i < 4; i++) {
      wisp(x - size + rand() * size, y + 45 * rand(), size * (.5 + .55 * rand()), rand()*12+2, '#ecffff45')
    }
  }
  for (let i = 0; i < 25; i++) {
    bank(80 + i * w/25, h + 8 - rand()*23, .95 + rand() * .63, 24 + rand()*48, true)
  }
  for (const [x, altitude, scale, height] of [
    [190, 64, 2.5, 75], [590, 173, 1.65, 36], [780, 52, 1.9, 58],
    [1110, 80, 2.1, 120], [1460, 180, 1.0, 40], [1590, 99, 2.25, 68],
    [1780, 72, 1.96, 135], [2130, 153, .86, 42], [2300, 48, 1.65, 44],
    [2480, 102, 2.4, 94], [2860, 218, 1.23, 45], [2900, 57, 1.87, 54],
    [3400, 85, 2.98, 91], [3824, 157, 1.4, 50], [3900, 45, 1.64, 48]
  ]) bank(x, h - altitude, scale, height)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const out = canvas.getContext('2d', {willReadFrequently:true})!
  out.drawImage(layer,-pad,0)
  out.drawImage(layer,w-pad,0)
  out.drawImage(layer,-w-pad,0)
  layer.width = layer.height = 0
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function skyDome(time: THREE.IUniform<number>) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { clouds: { value: makeClouds() }, time },
    vertexShader: `
      varying vec3 vRay;
      void main() {
        vRay = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: `
      uniform sampler2D clouds;
      uniform float time;
      varying vec3 vRay;
      void main() {
        vec3 ray = normalize(vRay);
        float h = max(0., ray.y);
        vec3 color = mix(vec3(.58,.93,1.),vec3(.060,.521,.99), smoothstep(.0,.45,h));
        color = mix(color, vec3(.008,.139,.629), smoothstep(.26, .97, h));
        float sun = max(dot(ray, normalize(vec3(-9.,16.,8.))), 0.);
        color += vec3(.44,.29,.12)*pow(sun, 6.) + vec3(1.,.96,.79)*pow(sun,110.) + smoothstep(.9991, .9995, sun);
        vec2 uv = vec2(atan(ray.x,-ray.z) / 6.2831853 + .5 + time*.00036, asin(min(h,.9999))*.6791);
        vec2 dx = dFdx(uv), dy = dFdy(uv);
        dx.x -= floor(dx.x+.5);
        dy.x -= floor(dy.x+.5);
        vec4 ink = textureGrad(clouds,uv,dx,dy);
        color = mix(color, ink.rgb, ink.a * smoothstep(.0,.024,h) * (1.-smoothstep(.76, .95, h)));
        color = mix(color, vec3(.072,.39,.69), 1.-smoothstep(-.018, -.003, ray.y));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }
    `
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 16), material)
  sky.name = 'Ciel et cumulus'
  sky.frustumCulled = false
  sky.renderOrder = 999
  return sky
}

// Bruit périodique compact. Deux échelles de houle et un canal de détails
// dans une seule lecture de texture, avec niveaux de détail pour le lointain.
function makeNoise() {
  const random = randomSource(172)
  const n = 256
  const data = new Uint8Array(n*n*4)
  const noise = (size: number) => {
    const a = Float32Array.from({ length: size * size }, random)
    const smooth = (t: number) => t*t*(3-2*t)
    return (x: number, y: number) => {
      const u = x/n*size, v = y/n*size
      const i = Math.floor(u), j = Math.floor(v)
      const dx = smooth(u-i), dy = smooth(v-j)
      const i1 = (i+1)%size, j1 = (j+1)%size
      return (1-dy)*((1-dx)*a[i+j*size]+dx*a[i1+j*size]) + dy*((1-dx)*a[i+j1*size]+dx*a[i1+j1*size])
    }
  }
  const f1 = noise(8), f2 = noise(16), f3 = noise(32), f4 = noise(64)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (x + y*n) * 4
    data[i] = 255 * (.72 * f1(x,y) + .28 * f2(x,y))
    data[i+1] = 255 * (.71 * f2(x,y) + .29 * f3(x,y))
    data[i+2] = 255 * (.67 * f3(x,y) + .33 * f4(x,y))
    data[i+3] = 255
  }
  const map = new THREE.DataTexture(data, n, n)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

function ocean(time: THREE.IUniform<number>, duckX: number, duckZ: number) {
  // Subdivisions serrées près du navire, plus espacées vers l'horizon.
  const geometry = new THREE.PlaneGeometry(2, 2, 148, 148).rotateX(-Math.PI/2)
  const pos = geometry.getAttribute('position')
  const expand = (x: number) => 45*x + 315*x**11
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, expand(pos.getX(i)), waterY, expand(pos.getZ(i)))
  const material = new THREE.ShaderMaterial({
    uniforms: { noiseTex: { value: makeNoise() }, time, duckOrigin: { value: new THREE.Vector2(duckX, duckZ) } },
    side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `
      uniform float time;
      varying vec3 vSea;
      varying vec2 vSlope;
      varying float hull;
      uniform vec2 duckOrigin;

      // Estimation de la distance à chaque flottaison, en mètres, par
      // sommet. Le pont du paquebot regarde +X et le canard regarde -X.
      float waterline(vec2 p) {
        float x = p.x/.957, u = max(0.,abs(x)-8.)*.05;
        float beam = 5.79 * (x<0. ? sqrt(max(0.,1.-pow(u,3.6))) : max(0.,1.-pow(u,2.32)));
        float liner = max(abs(p.y)-beam,abs(p.x)-26.8);
        vec2 local = duckOrigin-p;
        float d = local.x, r = abs(d)/(d>0. ? 15.5 : 16.4);
        float breadth = 4.65 * sqrt(max(0.,1.-pow(r,d>0. ? 2.45 : 3.3)));
        float pirate = max(abs(local.y)-breadth,abs(d-.43)-15.02);
        return min(liner,pirate);
      }

      void wave(inout vec3 p, inout vec2 slope, vec2 k, float scale, float speed) {
        float a = dot(k, p.xz) + time * speed;
        p.y += scale * sin(a);
        slope += k * scale * cos(a);
      }
      void main() {
        vec3 p = position;
        vec2 slope = vec2(0.);
        wave(p, slope, vec2(.51, .38), .134, 1.04);
        wave(p, slope, vec2(-.36, .86), .091, 1.48);
        wave(p, slope, vec2(.68, -1.35), .044, -.89);
        wave(p, slope, vec2(.18, 2.12), .032, 2.5);
        vSea = p;
        hull = waterline(p.xz);
        vSlope = slope;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }
    `,
    fragmentShader: `
      varying vec3 vSea;
      varying vec2 vSlope;
      varying float hull;
      uniform vec2 duckOrigin;
      uniform sampler2D noiseTex;
      uniform float time;

      void main() {
        vec3 eye = cameraPosition - vSea;
        vec3 viewDir = normalize(eye);
        float dist = length(eye);
        vec2 p = vSea.xz;
        vec3 a = texture2D(noiseTex, p*.028+time*vec2(.004,.012)).rgb;
        vec3 b = texture2D(noiseTex, p*vec2(.025,.056)+a.rg*.048+time*vec2(-.009,.014)).rgb;
        vec3 c = texture2D(noiseTex, (p+vec2(.44,-.90)*time)*vec2(.042,.083)+b.gr*.041).rgb;
        vec2 slope = vSlope + (b.rg + c.gb - 1.) * .25;
        float light = dot(slope, vec2(.57,-.56)) + (.35*a.g+.40*b.b+.25*c.g)-.50;
        float swell = smoothstep(-.21,.17,light);
        vec3 sea = mix(vec3(.001,.205,.486), vec3(.009,.680,.699), swell);
        float depth = smoothstep(.015, .42, abs(viewDir.y)) * (1.-smoothstep(20.,95.,dist));
        vec3 distant = mix(vec3(.008,.124,.462), vec3(.021,.414,.80), swell);
        sea = mix(distant, sea, depth);
        sea = mix(sea, vec3(.004,.223,.48), smoothstep(.20,.25,-light)*.36);
        float glint = .42*c.g + .3*b.b + .14*b.g + .14*a.b + dot(slope, vec2(.32,-.28));
        vec3 normal = normalize(vec3(-slope.x,1.,-slope.y));
        float spec = max(0., dot(reflect(-viewDir, normal), normalize(vec3(-9.,16.,8.))));
        float sun = pow(spec, 35.);
        float sparkle = smoothstep(.714,.754, glint+.095*sun);
        sea = mix(sea, vec3(.33,.86,.92), smoothstep(.643,.681, glint)*.45);
        sea = mix(sea, vec3(.96,1.,1.), max(sparkle,smoothstep(.70,.86,sun)));
        sea += vec3(.33,.31,.25)*sun;

        sea *= .68 + .32*smoothstep(-.7,3.8,hull);
        vec2 q = p-duckOrigin;
        float wake = abs(q.y) - (4.5 + max(0.,q.x)*.19);
        float fan = smoothstep(-1.,1.,q.x) * (1.-smoothstep(4.,44.,q.x));
        float froth = mix(a.g, c.b, .64) + .20*(b.g-.5);
        float rim = (1.-smoothstep(.03, 1.72, abs(hull+.52*(a.g-.5))));
        float trail = (1.-smoothstep(.05, 2.4, abs(wake+2.2*(b.r-.5)))) * fan;
        float foam = froth + max(rim*.35,trail*.32);
        sea = mix(sea, vec3(.15,.80,.81), smoothstep(.46,.51,foam)*max(rim,trail));
        sea = mix(sea, vec3(.83,.993,1.), smoothstep(.76,.802,foam)*smoothstep(.13,.53,max(rim,trail)));
        sea = mix(sea, vec3(.072,.39,.69), smoothstep(59.,234.,dist));
        if (eye.y<0.) sea *= vec3(.31,.59,.79);
        gl_FragColor = vec4(sea,1.);
        #include <colorspace_fragment>
      }
    `
  })
  const mesh = new THREE.Mesh(geometry,material)
  mesh.renderOrder = 998
  mesh.name = 'Houle, reflets et écume'
  mesh.frustumCulled = false
  return mesh
}

type V = THREE.Vector3

function islets() {
  const rand = randomSource(641)
  const coords: number[] = [], colors: number[] = []
  const tri = (a: V, b: V, c: V, tint: THREE.Color) => {
    coords.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    for (let i=0; i<3; i++) colors.push(tint.r,tint.g,tint.b)
  }
  const haze = new THREE.Color('#aee9ff')
  function crag(x: number, z: number, radius: number, height: number) {
    const n = 15, lean = (rand() - .5) * radius * .55
    const base = waterY - .86
    const step = (h: number, s: number) => Array.from({length: n}, (_, j) => {
      const r = s*radius*(.86+rand()*.28), a = tau*j/n
      return new THREE.Vector3(x+r*Math.sin(a)+lean*h, base+height*h*(.955+rand()*.09), z+r*Math.cos(a))
    })
    let last = step(0,1.52)
    const mist = Math.max(.18, Math.hypot(x,z)/320-.20)
    for (const [y, r, color] of [
      [.10, 1.03, '#b9c9b3'], [.71, .76, '#557b95'], [.90, .64, '#3f9088'],
      [.95, .48, '#5aad81'], [1,0,'#83ba82']
    ] as const) {
      const next = step(y,r)
      if (r===0) next.fill(new THREE.Vector3(x+lean,base+height,z))
      for (let j = 0; j < n; j++) {
        const k = (j+1)%n
        const shade = .86+.31*Math.cos(tau*(j+.5)/n+.83)+rand()*.16
        const c = new THREE.Color(color).multiplyScalar(shade).lerp(haze,mist)
        tri(last[j],last[k],next[j],c)
        tri(next[j],last[k],next[k],c)
      }
      last = next
    }
  }
  for (const [x,z,r,h] of [[-105,-145,12,16],[123,-86,10,9],[185,42,18,23],[66,176,10,13],[-150,95,16,15]]) {
    crag(x,z,r,h)
    for (let i=0; i<8; i++) {
      const d = (rand()-.5)*5
      crag(x+d*r, z+(rand()-.5)*2*r, r*(.24+rand()*.60), h*(.19+rand()*.57))
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coords,3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3))
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}))
  mesh.name = 'Îlots de haute mer'
  return mesh
}

// Un seul appel de dessin pour le vol des oiseaux. Les extrémités des ailes
// suivent le battement de l'épaule avec un léger retard.
function gulls() {
  const vertices: number[] = [], colors: number[] = []
  function add(tint: number, ...points: [number,number,number][]) {
    const c = new THREE.Color(tint)
    for (const p of points) {
      vertices.push(...p)
      colors.push(c.r,c.g,c.b)
    }
  }
  const dorsum = 0xffffff, belly = 0x9dbbd2, tip = 0x29496c
  for (const s of [-1,1]) {
    add(dorsum,[0,.09,.24],[s*.078,0,.03],[0,.055,-.23])
    add(belly,[0,.09,.24],[0,-.055,0],[s*.078,0,.03])
    add(belly,[0,-.055,0],[0,.055,-.23],[s*.078,0,.03])
    add(dorsum,[0,0,-.09],[s*.117,.04,-.30],[0,.062,-.32])
    add(0xe59032,[0,.086,.2],[0,.046,.33],[s*.04,.028,.2])
    add(dorsum,[0,.011,.09],[s*.40,.12,.02],[0,.01,-.12])
    add(dorsum,[0,.01,-.12],[s*.40,.12,.02],[s*.44,.114,-.13])
    add(0xf3f8ff,[s*.40,.12,.02],[s*.44,.114,-.13],[s*.67,.073,-.09])
    add(tip,[s*.44,.114,-.13],[s*.67,.073,-.09],[s*.82,-.017,-.202])
  }
  const count = 6, geometry = new THREE.BufferGeometry()
  const data = new THREE.Float32BufferAttribute(new Float32Array(count*vertices.length),3)
  data.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position',data)
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array(count).fill(colors).flat(),3))
  const mesh = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}))
  mesh.name = 'Goélands'
  mesh.frustumCulled = false
  const p = new THREE.Vector3(), rotation = new THREE.Euler()
  const update = (t: number) => {
    for(let i=0; i<count; i++) {
      const a = i * 2.26 + t*(.121+i*.007)
      const radius = 30 + i * 2.2
      const x = Math.sin(a) * radius, y = 7 + i*1.35 + Math.sin(a*2)*2.1, z = -Math.cos(a)*radius
      const flap = Math.sin(1.7*t + i*.70) * Math.max(0,Math.sin(.89*t + i))
      rotation.set(-.07*Math.cos(2*a), Math.PI/2-a, -.24+.07*Math.sin(a*3),'YXZ')
      const quiver = .22*Math.cos(t*1.7+i*.70)
      for(let j=0; j<vertices.length; j+=3) {
        const span = Math.abs(vertices[j])
        const lift = span*(.09+.39*flap) + Math.max(0, span-.41)*quiver
        p.set(vertices[j], vertices[j+1]+lift, vertices[j+2]).applyEuler(rotation)
        data.setXYZ((i*vertices.length + j)/3,x+p.x,y+p.y,z+p.z)
      }
    }
    data.needsUpdate = true
  }
  update(0)
  return {mesh,update}
}

export function createSea(duckX=5, duckZ=-25) {
  const group = new THREE.Group()
  group.name = 'Au large'
  const time = { value: 0 }
  const flock = gulls()
  group.add(skyDome(time), ocean(time,duckX,duckZ), islets(), flock.mesh)
  return {group, update(t:number) {
    time.value = t
    flock.update(t)
  }}
}
