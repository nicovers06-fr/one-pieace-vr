import * as T from 'three'
import {Shop, pi, tau, V, dark, oak, walnut, teak, gold, ivory, blue, deep, iron, paint, cooper, contactShadow, seeded} from './joinery'
const cinnabar=0xc9402b,red=0xb33027
const stamp=paint(512,256,c=>{
  c.strokeStyle=c.fillStyle='#452219';c.lineWidth=7
  c.beginPath();c.arc(256,36,16,0,tau);c.stroke()
  c.beginPath();c.moveTo(256,52);c.lineTo(256,153);c.moveTo(214,70);c.lineTo(298,70)
  c.moveTo(187,103);c.quadraticCurveTo(256,207,325,103);c.stroke()
  c.fillRect(73,98,90,7);c.fillRect(349,98,90,7)
  c.font='900 48px Georgia, serif';c.textAlign='center';c.fillText('LADY MARY',256,222)
})
const plaque=paint(1024,180,c=>{
  c.fillStyle='#ffe49a';c.textAlign='center';c.font='bold 102px Georgia,serif';c.fillText('LADY MARY',512,126)
  for(const x of [100,924]){
    c.beginPath();c.moveTo(x-25,90);c.lineTo(x,61);c.lineTo(x+25,90);c.lineTo(x,119);c.fill()
  }
})
function crate(filled=false){
  const c=new Shop(),h=filled?.51:.94
  for(let i=0;i<4;i++){
    c.plank(0,h*(i+.5)/4,0,.98,h/4-.008,.91,[oak,0xd18d4d,0xc58244,0xd69859][i])
  }
  for(const x of [-.475,.475])for(const z of [-.46,.46]){
    c.plank(x,h/2,z,.085,h,.084,teak)
    for(const y of [.062,h-.062])c.tube(x,y,z*1.1,.014,.014,.01,iron,8).rotation.x=pi/2
  }
  for(const y of [.045,h-.045])for(const d of [-1,1]){
    c.plank(0,y,d*.479,.96,.09,.046,teak)
    c.plank(d*.504,y,0,.044,.09,.94,teak)
  }
  if(filled){
    const r=seeded(418)
    for(let i=0;i<25;i++){
      const x=(i%5-2)*.176,z=(Math.floor(i/5)-2)*.164, y=h+.008+r()*.064
      c.ball(x,y,z,.099,i%3?0xff9016:0xf65715,.092)
      c.ball(x+.015,y+.086,z,.057,0x53813c,.016,.029).rotation.z=.34
    }
  }else{
    c.panel(stamp,0,.47,.457,.79,.43)
    c.plank(0,.47,-.485,1.12,.1,.047,teak).rotation.z=.718
    for(const d of [-1,1])c.plank(d*.507,.47,0,.045,.112,1.19,teak).rotation.x=.74
  }
  return c.root
}

function lamp(c:Shop,x:number,z:number,y:number){
  c.line(V(x,4.42,z),V(x,y+.42,z),.015,iron)
  c.ring(x,y+.34,z,.086,.016,gold)
  c.tube(x,y+.216,z,.07,.224,.128,deep)
  c.tube(x,y+.156,z,.232,.232,.033,gold)
  c.ball(x,y,z,.147,0xffdb77,.207,.147,true)
  c.tube(x,y-.185,z,.206,.164,.081,deep)
  c.tube(x,y-.218,z,.17,.12,.038,gold)
  for(let n=0;n<6;n++){
    const dx=.153*Math.cos(n*pi/3), dz=.153*Math.sin(n*pi/3)
    c.line(V(x+dx,y-.18,z+dz),V(x+1.25*dx,y+.15,z+1.25*dz),.012,iron)
  }
}

function lifebuoy(c:Shop,x:number,y:number,z:number){
  c.ring(x,y,z,.42,.092,ivory)
  for(let i=0;i<4;i++)c.ring(x,y,z,.42,.097,cinnabar,.48).rotation.z=i*pi/2+.56
  c.ring(x,y,z,.555,.017,teak)
  for(let i=0;i<4;i++){
    const a=pi*.25+i*pi/2
    c.line(V(x+Math.cos(a)*.47,y+Math.sin(a)*.47,z),V(x+Math.cos(a)*.554,y+Math.sin(a)*.554,z),.028,teak)
  }
}

function larder(c:Shop){
  for(const x of [-5.47,5.47]){
    c.plank(x,.54,6.65,4.25,1.05,1.02,blue)
    c.plank(x,1.084,6.65,4.35,.112,1.16,teak)
    c.plank(x,1.16,6.65,4.36,.06,1.16,ivory)
    c.plank(x,.103,6.135,4.22,.11,.08,deep)
    for(let i=-1.5;i<2;i++){
      const u=x+i*1.03
      c.plank(u,.578,6.11,.947,.794,.085,0x40788a)
      c.plank(u,.578,6.06,.736,.6,.03,blue)
      c.ball(u+.303,.756,6,.046,gold)
    }
    for(const y of [2.26,3.21]){
      c.plank(x,y,6.87,4.12,.092,.592,oak)
      c.plank(x,y+.09,6.594,4.12,.06,.04,teak)
      for(let i=0;i<12;i++){
        const a=x-1.77+i*.313, b=y+.055, h=.25+(i*7%5)*.043
        const hue=[0x235653,0x87372c,0xE2B267,0x225251,0x367d85,0x915024,0xefdfa9][(i+(y>3?3:0))%7]
        c.tube(a,b+h*.5,6.86,.107,.116,h,hue,12)
        c.tube(a,b+h+.049,6.86,.052,.109,.102,hue,12)
        c.tube(a,b+h+.14,6.86,.048,.05,.106,hue,12)
        c.tube(a,b+h+.205,6.86,.056,.055,.046,teak,12)
        c.tube(a,b+.17,6.86,.116,.118,.098,ivory,12)
      }
    }
  }
  for(const x of [-3.9,-4.57,-5.24,-5.91]){
    c.tube(x,1.267,6.6,.218,.193,.165,ivory)
    c.tube(x,1.35,6.6,.198,.187,.007,0x733c24)
    c.ring(x+.231,1.285,6.6,.086,.022,ivory)
  }
  for(const x of [4,5.42,6.75]){
    c.tube(x,1.404,6.58,.44,.416,.425,0xc66435)
    c.tube(x,1.641,6.58,.185,.468,.096,iron)
    c.ball(x,1.73,6.58,.099,gold,.058)
    for(const i of [-1,1])c.ring(x+.461*i,1.539,6.58,.114,.021,iron).rotation.x=pi/2
  }
}

function stringFlags(c:Shop,z:number,x0:number,x1:number,y:number,dip:number){
  const count=16, line=(t:number)=>V(x0+(x1-x0)*t,y-Math.sin(pi*t)*dip,z+.21*Math.sin(t*tau))
  c.rope(Array.from({length:11},(_,i)=>line(i/10)),.012,dark,36)
  for(let i=0;i<count;i++){
    const a=line((i+.16)/count),b=line((i+.84)/count),s=a.clone().lerp(b,.5)
    s.y-=.4; s.x+=Math.cos(i)*.07; s.z+=.08
    const g=new T.BufferGeometry().setFromPoints([a,s,b,b,s,a])
    g.computeVertexNormals();g.setAttribute('uv',new T.Float32BufferAttribute(new Array(12).fill(0),2))
    c.mesh(g,0,0,0,[0xd73d33,0xf9bd46,0x238b96,ivory][i%4])
  }
}

export function createGalley(){
  const shell=new Shop(),c=new Shop(),r=seeded(723)
  // Wide teak planks, staggered joints, pegs and narrow caulk lines.
  shell.plank(0,.001,0,16,.003,15,dark)
  for(let i=0;i<46;i++){
    const z=(i+.5)*15/46-7.5
    let x=-8
    while(x<7.999){
      const w=Math.min(8-x,(x===-8?1.32:3.47)+r()*2.2)
      const tone=[0xc58958,0xdfa464,0xd69657,0xe6ac72,0xd99c68,0xdf9f5d][(r()*6)|0]
      shell.plank(x+w/2,.003,z,w-.009,.004,15/46-.008,tone)
      for(const d of [-.092,.092])if(w>.1)shell.tube(x+.048,.0053,z+d,.01,.01,.001,walnut,6)
      x+=w
    }
  }
  shell.plank(0,4.696,0,16,.208,15,walnut)
  for(let i=-3;i<=3;i++)shell.plank(2.53*i,4.488,0,.26,.23,15,dark)
  for(const z of [-7.23,-3.15,0,3.36,7.23]){
    shell.plank(0,4.38,z,16,.286,.31,walnut)
    shell.plank(0,4.226,z,16,.038,.286,teak)
  }
  for(const side of [-1,1]){
    const x=side*7.849
    for(const z of [4.34,-4.34]){
      shell.plank(x,2.32,z,.215,4.64,6.22,blue)
      for(let i=0;i<12;i++)shell.plank(x-side*.124,.16+.32*i,z,.056,.312,6.21,i<4?walnut:0xf8dba4)
      for(const y of [.2,1.27,3.75,4.16])shell.plank(x-side*.16,y,z,.086,.138,6.22,y===1.27?gold:dark)
      const s=z<0?-1:1
      for(const p of [2.7,5.69]){
        const xx=x-side*.181
        shell.tube(xx,2.43,p*s,.597,.597,.04,deep,32).rotation.z=pi/2
        shell.tube(xx-side*.036,2.43,p*s,.465,.465,.044,0x64b9c9,32).rotation.z=pi/2
        shell.ring(xx-side*.055,2.43,p*s,.502,.058,gold).rotation.y=pi/2
        for(let i=0;i<8;i++)shell.ball(xx-side*.098,2.43+.501*Math.cos(i*pi/4),p*s+.501*Math.sin(i*pi/4),.024,dark)
      }
    }
    shell.plank(x,3.872,0,.27,1.542,2.53,blue)
    for(const z of [-1.26,1.26])shell.plank(x,1.57,z,.36,3.13,.18,walnut)
    shell.plank(x,3.095,0,.398,.158,2.841,teak)
    shell.plank(side*6.276,2.262,-7.318,3.43,4.526,.29,blue)
    shell.plank(side*6.302,2.4,-7.135,3.36,2.1,.087,0xffd895)
    lifebuoy(c,side*6.17,2.44,-7.008)
    for(const z of [-7.16,-3.15,3.36,7.1]){
      const u=side*4.48
      shell.plank(u,2.2,z,.381,4.4,.375,walnut)
      for(const y of [.23,.75,3.59,4.03]){
        shell.plank(u,y,z,.455,.175,.44,deep)
        shell.plank(u,y+.105,z,.454,.047,.45,gold)
      }
      shell.plank(u-.545*side,3.81,z,.237,1.61,.211,walnut).rotation.z=side*.87
    }
    lamp(c,side*3.79,-2.99,2.914)
    lamp(c,side*3.65,3.326,3.182)
  }
  // Window to the sea on the opposite side.
  for(const x of [-5.46,5.46])shell.plank(x,2.3,7.292,5.08,4.6,.233,blue)
  for(const y of [.6,4])shell.plank(0,y,7.293,6.05,1.2,.23,walnut)
  for(let i=-3;i<=3;i++)shell.plank(.985*i,2.36,7.289,.119,2.544,.222,teak)
  for(const y of [1.207,2.477,3.38])shell.plank(0,y,7.293,6.14,.102,.318,teak)
  shell.plank(0,3.912,7.115,5.95,.788,.062,deep)
  shell.panel(plaque,0,3.912,7.073,4.833,.843).rotation.y=pi
  // Open serving hatch facing the other vessel.
  shell.plank(0,.183,-7.351,9.12,.36,.25,blue)
  shell.plank(0,.373,-7.351,9.12,.09,.26,ivory)
  for(let i=-10;i<=10;i++)shell.tube(i*.436,.686,-7.351,.04,.055,.592,ivory)
  shell.plank(0,.99,-7.351,9.08,.112,.274,walnut)
  shell.plank(0,1.051,-7.351,9.08,.027,.28,teak)
  stringFlags(c,-4.91,-7.7,7.7,4.22,.844)
  stringFlags(c,5.09,-7.7,7.7,4.26,.729)
  larder(c)

  const barrels=new Shop();cooper(barrels)
  function barrel(x:number,z:number,s:number){
    c.add(barrels.root.clone(),x,.006,z,r()*pi,s)
    contactShadow(c,x,z,s*1.66,s*1.55)
  }
  const cargo=[
    [-3.95,-1.27,.05,1.1],[-3.01,-1.822,-.22,.957],[-4.12,-2.583,-.4,.95],
    [3.804,-2.21,.183,.98],[5.075,-2.34,-.6,1.12],[5.346,-3.92,.1,1],
    [6.379,3.66,.47,.88],[-6.478,4.06,.14,1.11],[-5.19,4.45,-.08,.96],
    [6.384,-5.829,-.42,1.03],[-5.563,-5.84,.22,.93],
  ]
  for(const [x,z,a,s] of cargo){
    c.add(crate(),x,.006,z,a,s)
    contactShadow(c,x,z,2.12*s,2.03*s)
    if(x===-3.95||x===3.804||x===-5.19||x===6.384)c.add(crate(true),x,.006+s*.94,z,a-.083,s*.96)
    if(x===-6.478||x===5.075)c.add(crate(),x,.006+s*.94,z,a+.1,s*.87)
  }
  for(const [x,z,s] of [[-3.16,-.604,.87],[3.605,-.923,.893],[4.405,-.651,1.055],[-4.1,-4.729,.93],[-3.114,-5.075,1.073],[6.281,2.475,1],[-6.35,2.584,.938],[3.359,5.19,.942],[3.15,-4.17,1.05],[3.673,-5.239,1.19]])barrel(x,z,s)
  for(const side of [-1,1]){
    const x=side*4.496
    for(let i=0;i<6;i++)c.ring(x+.013*i,2.335,-2.93+i*.031,.311-.012*i,.025,0xd79c56).scale.y=1.562
    c.rope([V(x,2.83,-2.812),V(x,2.228,-2.632),V(x+.068,1.38,-2.65),V(x+.266,1.201,-2.515)],.025,teak)
  }
  const scene=shell.finish('Lady Mary • cambuse',false)
  scene.add(c.finish('Épicerie • réserves et ustensiles'))
  return scene
}
