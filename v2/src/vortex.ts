import * as T from 'three'
import { seaMesh } from './ocean'

const { PI, sin, cos, log, max, pow } = Math
const tau = PI * 2
const waterY = -3.2
const speed = .39
const winding = 3.75
const smooth = T.MathUtils.smoothstep

/** Waterline at x = r cos(angle), z = r sin(angle). Matches the vertex displacement below. */
export function vortexY(r:number,angle:number,seconds:number){
  const x = r*cos(angle), z = r*sin(angle)
  const waves = .115*sin(.54*x+.65*z+seconds*1.21) + .091*sin(-.73*x+.34*z+seconds*1.36)
    + .038*sin(1.37*x+.11*z-seconds*1.69) + .028*sin(-.44*x+1.63*z+seconds*1.92)
  const phase = angle-speed*seconds+winding*log(.9+r)
  const lip = .42*pow(max(0,cos(3*phase)),5) + .10*sin(6*phase+r-seconds*.81)
  const depth = -10.6/(1+.38*r*r)
  return waterY+waves+(depth+lip*smooth(r,.75,2))*(1-smooth(r,9,16))
}

function funnel(clock:T.IUniform<number>){
  // Pack most vertices into the first 16 metres. The last rings run to the horizon.
  const sides=144, rings=78
  const mesh = new T.PlaneGeometry(1,1,sides,rings)
  const pos=mesh.attributes.position,polar=mesh.attributes.uv
  for(let i=0;i<=rings;i++){
    const r=i<57 ? 16*pow(i/56,1.42) : 16+pow((i-56)/22,2.4)*505
    for(let j=0;j<=sides;j++){
      const a=tau*j/sides,k=i*(sides+1)+j
      pos.setXYZ(k,r*cos(a),waterY,r*sin(a))
      polar.setXY(k,a,r)
    }
  }
  const sea=seaMesh(clock,mesh,{
    varyings:`
      varying vec3 swirl;
    `,
    vertex:`
      float r=uv.y;
      float phase=uv.x-clock*${speed}+${winding}*log(.9+r);
      float lip=.42*pow(max(0.,cos(3.*phase)),5.)+.10*sin(6.*phase+r-clock*.81);
      float depth=-10.6/(1.+.38*r*r);
      atSea.y+=(depth+lip*smoothstep(.75,2.,r))*(1.-smoothstep(9.,16.,r));
      swirl=vec3(r,phase,uv.x);
    `,
    fragment:`
      if (swirl.x<16.){
        float r=swirl.x;
        float phase=swirl.y;
        float fade=1.-smoothstep(9.,16.,r);
        // Follow the moving streamlines, including through the azimuth seam.
        vec2 st=vec2(phase*.15915494,log(r+.9)*.345-clock*.045);
        vec4 eddy=texture2D(pattern,st+vec2(clock*.013,0.));
        vec4 spray=texture2D(pattern,st*vec2(2.,2.8)+eddy.rg*.041-vec2(clock*.018,0.));
        float angle=phase+(eddy.r-.5)*.24+(spray.g-.5)*.045;
        float swell=cos(angle*3.);
        float foamline=cos(angle*6.+r*.85-.81*clock);
        float fine=sin(24.*angle+2.7*sin(swirl.z*2.+r-clock));
        float noise=.46*eddy.b+.23*spray.a+.31*spray.g;
        float current=swell*.23+noise*.63+foamline*.074+fine*.035;
        float depth=smoothstep(.45,7.,r);
        vec3 cobalt=mix(vec3(.002,.021,.106),vec3(.001,.158,.454),depth);
        vec3 aqua=mix(vec3(.008,.225,.43),vec3(.017,.655,.785),depth);
        vec3 whirl=mix(cobalt,aqua,smoothstep(.11,.7,current));
        whirl=mix(whirl,col,.19*depth);
        // Broken ribbons of foam, with longer continuous strands on the wave lips.
        float ridge=swell+noise*.62+.1*fine;
        float froth=smoothstep(1.185,1.265,ridge);
        froth=max(froth,smoothstep(1.29,1.34,foamline+.58*noise));
        froth=max(froth,.7*smoothstep(1.61,1.72,fine+noise));
        float fringe=smoothstep(1.04,1.26,ridge);
        float line=1.-smoothstep(.012,.068,abs(ridge-.91));
        whirl=mix(whirl,vec3(.19,.896,.947),max(.66*line,fringe));
        whirl=mix(whirl,vec3(.923,.993,1.),froth);
        whirl*=.2+.8*smoothstep(.9,4.2,r);
        whirl=mix(vec3(.001,.009,.038),whirl,smoothstep(.58,1.38,r));
        col=mix(col,whirl,fade);
      }
    `
  })
  sea.name='Entonnoir'
  sea.material.side=T.DoubleSide
  sea.frustumCulled=false
  return sea
}

function spindrift(){
  // Small torn sheets spring from each moving lip, with droplets following ballistic arcs.
  const positions:number[]=[],colours:number[]=[],indices:number[]=[]
  const segments=20
  const jets=Array.from({length:15},(_,i)=>({
    start:2.35+Math.floor(i/3)*1.98+.49*cos(i*1.2),
    angle:tau*(i%3)/3,
    phase:i*1.73
  }))
  const palette=[0x35bbd6,0xb1f5ff,0xfffffb].map(c=>new T.Color(c))
  for(let i=0;i<jets.length;i++){
    for(let j=0;j<=segments;j++){
      const first=positions.length/3
      for(let k=0;k<3;k++){
        positions.push(0,0,0)
        colours.push(palette[k].r,palette[k].g,palette[k].b)
        const n=first+k
        if(j<segments && k<2)indices.push(n,n+3,n+1,n+1,n+3,n+4)
      }
    }
  }
  const geo=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos)
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  geo.setIndex(indices)
  const crests=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  crests.frustumCulled=false
  crests.name='Crêtes écumantes'
  const perJet=15
  const drops=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xf1ffff}),jets.length*perJet)
  drops.frustumCulled=false
  drops.name='Embruns'
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix=new T.Matrix4(),rotation=new T.Quaternion(),scale=new T.Vector3(),p=new T.Vector3()
  const up=new T.Vector3(0,1,0),velocity=new T.Vector3()
  const update=(progress:number,t:number)=>{
    let idx=0
    const force=.83+.36*smooth(progress,0,.78)
    for(let i=0;i<jets.length;i++){
      const jet=jets[i],ph=jet.phase
      const r0=jet.start+.3*sin(t*.71+ph)
      const a0=jet.angle+speed*t-winding*log(r0+.9)
      const pulse=force*(.64+.31*sin(3.2*t+ph)+.23*cos(t*5.7+ph))
      const length=1.92+.61*sin(ph*1.24)
      for(let j=0;j<=segments;j++){
        const s=j/segments
        const a=a0+(s-.5)*length/r0
        const r=r0-(a-a0)*(r0+.9)/winding
        const x=cos(a),z=sin(a)
        const base=vortexY(r,a,t)
        const h=pulse*sin(s*PI)*(.55+.26*sin(j*.74-t*2+ph)+.11*sin(j*1.86+ph+t*4))
        pos.setXYZ(idx++,x*(r+.18),base-.28,z*(r+.18))
        pos.setXYZ(idx++,x*(r+.06)-.13*h*z,base+.72*h,z*(r+.06)+.13*h*x)
        pos.setXYZ(idx++,x*(r-.13*h)-.53*h*z,base+h,z*(r-.13*h)+.53*h*x)
      }
      const root=vortexY(r0,a0,t)
      for(let j=0;j<perJet;j++){
        const id=i*perJet+j
        const f=(t*(1.17+.28*sin(id*27))+id*.61803)%1
        const life=4*f*(1-f)
        const a=a0+(.74*sin(id*47)+.95*f)/r0
        const r=r0+.38*cos(id*30)-.53*f
        const height=force*(.89+.63*sin(id*17)+.29*cos(ph))
        p.set(r*cos(a),root+.09+life*height,r*sin(a))
        velocity.set(-sin(a),4*(1-2*f)*height,cos(a)).normalize()
        rotation.setFromUnitVectors(up,velocity)
        const size=(.036+.019*cos(id*19))*life
        scale.set(size,size*(1.72+.57*cos(id*7)),size)
        drops.setMatrixAt(id,matrix.compose(p,rotation,scale))
      }
    }
    drops.instanceMatrix.needsUpdate=true
    pos.needsUpdate=true
  }
  return {crests,drops,update}
}

export function createVortex(){
  const group=new T.Group(),clock={value:0},spray=spindrift()
  group.name='Tourbillon'
  group.add(funnel(clock),spray.crests,spray.drops)
  function update(progress:number,seconds:number){
    clock.value=seconds
    spray.update(progress,seconds)
  }
  update(0,0)
  return {group,update}
}
