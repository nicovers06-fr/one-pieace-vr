import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type XYZ = [number,number,number];
const V = (p:XYZ) => new T.Vector3(...p);
const {sin,cos,PI,abs,pow} = Math;
const ivory=0xfff7dd, shell=0xfffaf2, gold=0xeaa043, honey=0xffce68, rose=0xf16a94,
  peach=0xffadc3, red=0xcf345c, cherry=0xe33462, shadow=0x9c3353, ink=0x30253a, dark=0x5c3030,
  rope=0x59362c, walnut=0x814135, oak=0xae6039, leather=0xc57844, brass=0xb87133, iron=0x41384b;

/** Build a static, exportable ship around its deck origin, with live pennants. */
export function createDuck() {
  const group = new T.Group();
  group.name = 'Miss Love Duck';
  const base = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const axis = new T.Vector3(0,1,0);
  // The deck gets a continuous grain running fore-and-aft.
  const grain=document.createElement('canvas');
  grain.width=512;grain.height=512;
  const brush=grain.getContext('2d')!;
  brush.fillStyle='white';brush.fillRect(0,0,512,512);
  for(let i=0;i<560;i++) {
    const x=(i*313)%512,y=(i*213)%580-68;
    brush.fillStyle=i%4?'rgba(130,53,24,.083)':'rgba(107,33,12,.155)';
    brush.beginPath();brush.moveTo(x,y);brush.quadraticCurveTo(x+sin(i)*5,y+47,x,y+105+67*cos(i));
    brush.quadraticCurveTo(x+sin(i)*5+3,y+47,x,y);brush.fill();
  }
  const map=new T.CanvasTexture(grain);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const timber=base.clone();timber.map=map;
  const batch:T.BufferGeometry[]=[];
  const flags:((t:number)=>void)[]=[];
  const add=(g:T.BufferGeometry,c:number,p:XYZ=[0,0,0])=>{
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    if(!g.attributes.normal)g.computeVertexNormals();
    g.deleteAttribute('uv');
    g.translate(...p);
    const colors=new Float32Array(g.attributes.position.count*3), col=new T.Color(c);
    for(let i=0;i<colors.length;i+=3)col.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    g.userData.timber=[dark,oak,walnut,leather,0x985032,0x9f5837,0xa35b37,0xc67949,0xcb7f49,0xce8551,0xd18c52,0xc17a44].includes(c);
    batch.push(g);
  };
  function flush(name:string,wood=false) {
    const merged=mergeGeometries(batch);
    if(wood) {
      const p=merged.attributes.position,uv=new Float32Array(p.count*2);
      let start=0;
      for(const g of batch){
        const end=start+g.attributes.position.count;
        if(g.userData.timber) {
          g.computeBoundingBox();
          const size=g.boundingBox!.getSize(new T.Vector3());
          const longX=size.x>size.z&&size.x>size.y, longY=size.y>size.z&&size.y>size.x;
          for(let i=start;i<end;i++) {
            const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
            uv[i*2]=(longX?y+z:longY?x+z:x+y)/1.8;
            uv[i*2+1]=(longX?x:longY?y:z)/3.2;
          }
        }
        start=end;
      }
      merged.setAttribute('uv',new T.BufferAttribute(uv,2));
    }
    const mesh = new T.Mesh(merged,wood?timber:base);
    mesh.name=name; mesh.castShadow=mesh.receiveShadow=true; group.add(mesh);
    batch.forEach(g=>g.dispose()); batch.length=0;
  }
  function box(p:XYZ,size:XYZ,c:number,yaw=0) {add(new T.BoxGeometry(...size).rotateY(yaw),c,p)}
  function oval(p:XYZ,r:XYZ,c:number,seg=12) {
    add(new T.SphereGeometry(1,seg,Math.ceil(seg*.65)).scale(...r),c,p);
  }
  function bar(a:XYZ,b:XYZ,r:number,c:number,n=7,end=r) {
    const A=V(a),B=V(b),D=B.clone().sub(A);
    const g=new T.CylinderGeometry(end,r,D.length(),n,1,r<.061);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,D.normalize()));
    add(g,c,A.lerp(B,.5).toArray());
  }
  function tube(points:XYZ[],r:number,c:number,n=6,s=points.length-1) {
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(V)),s,r,n),c);
  }
  function grid(n:number,m:number,fn:(u:number,v:number)=>XYZ) {
    const p=[],uv=[],idx=[];
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++) {
      p.push(...fn(i/n,j/m)); uv.push(i/n,j/m);
      const k=j*(n+1)+i;
      if(j<m&&i<n)idx.push(k,k+1,k+n+1,k+n+1,k+1,k+n+2);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();return g;
  }
  function heart(p:XYZ,w:number,c:number,yaw:number,depth=.05) {
    const a=new T.Shape();
    a.moveTo(0,.27);a.bezierCurveTo(-.21,.64,-.64,.32,-.46,.01);
    a.bezierCurveTo(-.40,-.12,-.16,-.29,0,-.48);
    a.bezierCurveTo(.16,-.29,.40,-.12,.46,.01);
    a.bezierCurveTo(.64,.32,.21,.64,0,.27);
    const g=new T.ExtrudeGeometry(a,{steps:1,depth,bevelSegments:1,bevelSize:.014,bevelThickness:.017,curveSegments:6});
    add(g.scale(w,w,1).rotateY(yaw),c,p);
  }
  const both=[-1,1];
  const width=(z:number)=>5*Math.sqrt(Math.max(.0005,1-pow(abs(z)/(z>0?16:17),z>0?2.45:3.3)));
  function line(a:number,b:number,n:number,fn:(z:number)=>XYZ) {
    return Array.from({length:n+1},(_,i)=>fn(a+(b-a)*i/n));
  }

  // Rounded hull, narrowing below the waterline. The planking follows the sheer.
  const bow=16, stern=-15;
  function skin(s:number,y:number,z:number):XYZ {
    const sheer = .54*pow(abs(z/16),3);
    const d = Math.max(0, -y-1.6);
    return [s*width(z)*(1-.035*d*d+.016*cos(y*1.4)),y+sheer,z*(1-.008*d*d)];
  }
  const rings:[number,number][]=[[-6.85,dark],[-4.8,shadow],[-3.63,red],[-3.3,rose],[-2.8,peach],
      [-2.57,ivory],[-2.4,peach],[-2.1,rose],[-1.53,peach],[-.96,rose],[-.39,peach],[.01,rose],[.56,rose]];
  for(const s of both) {
    for(let i=1;i<rings.length;i++) {
      const [y0,c]=rings[i-1],[y1]=rings[i];
      add(grid(56,i<4?2:1,(u,v)=>skin(s,y0+(y1-y0)*v,stern+31*u)),c);
    }
    for(const [h,r,c] of [[-2.8,.086,red],[-2.55,.082,ivory],[-.44,.105,shadow],[-.32,.09,gold],[.48,.11,ivory]]) {
      tube(line(stern,bow,64,z=>skin(s,h,z)),r,c);
    }
    for(const z of [-11.4,-9.6,-4.7,-2.35,0,2.35,4.7,9.45,11.25]) {
      const h=-1.42+.5*pow(abs(z/16),3), x=width(z), slope=(width(z+.1)-width(z-.1))*5;
      const pos=(d:number):XYZ=>[s*(x+d),h,z-slope*d];
      bar(pos(-.2),pos(.065),.405,shadow,20);
      bar(pos(.06),pos(.14),.346,gold,20);
      bar(pos(.14),pos(.15),.255,ink,20);
      oval([s*(x+.146),h+.112,z-.055-slope*.15],[.026,.03,.095],0x769db2,8);
    }
    for(const z of [-7,7]) {
      const x=width(z),yaw=s*(PI/2+Math.atan((width(z+.1)-width(z-.1))*5));
      heart([s*(x+.04),-1.32,z],2.08,shadow,yaw,.12);
      heart([s*(x+.165),-1.32,z],1.96,ivory,yaw);
      heart([s*(x+.24),-1.32,z],1.61,cherry,yaw);
    }
  }
  add(grid(1,32,(u,v)=>skin(2*u-1,-6.85+7.41*v,bow)),rose);
  for(let i=1;i<rings.length-1;i++){
    const [y0,c]=rings[i-1],[y1]=rings[i];
    add(grid(1,i<4?2:1,(u,v)=>skin(2*u-1,y0+(y1-y0)*v,stern)),c);
  }
  add(grid(1,56,(u,v)=>skin(2*u-1,-6.85,stern+(bow-stern)*v)),dark);
  for(const [h,r,c] of [[-2.8,.086,red],[-2.55,.082,ivory],[-.44,.105,shadow],[-.32,.09,gold],[.48,.11,ivory]]) {
    bar(skin(-1,h,stern),skin(1,h,stern),r,c);
  }
  for(const h of [.65,2.52,2.7])bar([-2.86,h,-15.08],[2.86,h,-15.08],.107,h===2.7?ivory:red);
  bar([0,-.55,-15.21],[0,-5.7,-15.03],.15,walnut,12);
  for(const h of [-.77,-1.61,-2.71]) {
    const z=skin(1,h,stern)[2];
    box([0,h,z-.077],[.66,.135,.21],brass);
    bar([0,h-.097,-15.157],[0,h+.097,-15.157],.187,brass,12);
  }
  box([0,-3.91,-15.57],[.21,2.79,1.08],shadow);
  box([0,-4.24,-16.31],[.187,2.07,.52],red);
  bar([0,-6.7,-12],[0,-6.7,12],.23,dark);
  flush('Coque et hublots');

  // Cabin sides, transom and paired stairs at the front of the quarterdeck.
  for(const [a,b,y] of [[stern,-8,2.7],[11,15.97,1.30]]) {
    for(const s of both) {
      add(grid(32,1,(u,v)=>[s*(width(a+(b-a)*u)-.105),-.03+(y+.2)*v,a+(b-a)*u]),peach);
      for(const h of [.65,y-.18,y])tube(line(a,b,24,z=>[s*(width(z)-.055),h,z]),.105,h===y?ivory:red);
    }
    if(a>0)for(const z of [a,b])box([0,y/2,z],[2*width(z)-.14,y,.16],peach);
    const z=a<0?-8:11,d=z<0?1:-1;
    for(const s of both) {
      const x=s*(width(z)-1.0),n=Math.ceil(y/.22);
      for(let i=0;i<n;i++)box([x,(i+1)*y/n-.072,z+d*(n-i-.5)*.255],[1.35,.144,.28],i%2===0?leather:oak);
      for(const dx of [-.65,.65]) {
        bar([x+dx,.01,z+d*n*.255],[x+dx,y-.10,z],.085,walnut);
        bar([x+dx,.86,z+d*n*.255],[x+dx,y+.8,z],.07,ivory);
        for(const f of [.06,.52,.985]) bar([x+dx,y*f,z+d*n*.255*(1-f)],[x+dx,y*f+.855,z+d*n*.255*(1-f)],.057,rose);
      }
    }
  }
  // Leaded windows along the gallery.
  function windowAt(x:number,z:number,yaw:number) {
    function pane(a:number,b:number,d:number,w:number,h:number,c:number){
      box([x+a*cos(yaw)+d*sin(yaw),1.49+b,z-a*sin(yaw)+d*cos(yaw)],[w,h,.09],c,yaw);
    }
    pane(0,0,0,1.27,1.44,red);pane(0,0,.05,1.18,1.34,ivory);pane(0,0,.1,.97,1.11,0x345573);
    pane(0,0,.15,.046,1.12,honey);pane(0,.09,.15,1,.05,honey);
    pane(0,-.7,.1,1.35,.08,brass);
  }
  for(const s of both) {
    windowAt(1.69*s,-7.91,0);
    for(const z of [-9.16,-10.84,-12.52,-14.2]) windowAt((width(z)+.01)*s,z,s*(PI/2+Math.atan((width(z+.1)-width(z-.1))*5)));
    for(const z of [-13,-9.6])box([s*(width(z)-.22),1.53,z],[.43,2.28,.19],red);
  }
  heart([0,1.49,-15.12],1.9,ivory,PI);heart([0,1.49,-15.19],1.52,cherry,PI);
  // Light through a pair of aft windows, with an open central passage from the deck.
  for(const s of both) {
    box([s*(width(-8)+.72)/2,1.35,-8],[width(-8)-.84,2.7,.16],rose);
    box([s*.79,1.20,-8],[.13,2.4,.32],ivory);
    box([s*.8,.18,-8],[.17,.36,.38],brass);
    box([s*.8,2.12,-8],[.17,.09,.38],gold);
    box([s*2.39,1.35,-8],[.16,2.7,.29],red);
    for(const k of both)box([1.74*s+.576*k,1.60,-15],[.105,1.44,.27],ivory);
    for(const h of [.88,2.30])box([1.74*s,h,-15],[1.28,.116,.27],ivory);
    box([1.74*s,1.59,-15],[.06,1.42,.09],brass);
    box([1.74*s,1.70,-15],[1.24,.08,.09],brass);
    box([s*(width(-15)+2.36)/2,1.35,-15],[width(-15)-2.36,2.7,.18],peach);
    box([s*1.74,.417,-15],[1.29,.834,.163],rose);
    box([s*1.74,2.516,-15],[1.29,.368,.163],peach);
    windowAt(1.69*s,-8.10,PI);
  }
  box([0,1.35,-15],[2.28,2.70,.18],peach);
  box([0,2.51,-8],[1.74,.38,.16],rose);
  box([0,2.33,-8],[1.85,.14,.31],ivory);
  box([0,2.43,-8],[2.04,.07,.38],gold);
  box([0,.021,-8],[1.54,.038,.36],oak);
  // Door pushed open against port side of passage.
  for(let i=0;i<7;i++)box([-.77,1.147,-8.25-i*.2],[.098,2.28,.192],i%2===0?oak:leather);
  for(const y of [.27,2.02])box([-.77,y,-8.85],[.154,.154,1.41],walnut);
  for(const s of both) {
    heart([-.77+.062*s,1.40,-8.85],.54,honey,s*PI/2);
    oval([-.77+.105*s,.99,-9.34],[.08,.08,.08],gold,8);
  }
  flush('Gaillards et cabine');

  // Captain's cabin. The interior timbers sit just inside the curved hull.
  add(grid(1,28,(u,v)=>[(2*u-1)*width(-15+7*v),-.014,-15+7*v]),dark);
  for(let i=0;i<22;i++) {
    add(grid(1,15,(u,v)=>[(2*(i+.022+.956*u)/22-1)*width(-15+7*v),0,-15+7*v]),[oak,0x985032,0x9f5837,0xa35b37][i%4]);
  }
  for(const s of both){
    add(grid(32,1,(u,v)=>[s*(width(-15+u*7)-.175),2.63*v,-15+u*7]),ivory);
    for(const h of [.31,2.4])tube(line(-15,-8,24,z=>[s*(width(z)-.185),h,z]),.099,walnut);
    for(const z of [-14.04,-12.52,-10.84,-9.16]) {
      const yaw=s*(PI/2+Math.atan((width(z+.1)-width(z-.1))*5));
      windowAt((width(z)-.25)*s,z,yaw+PI);
    }
  }
  for(const z of [-14.79,-13.36,-11.68,-10.0,-8.34]) {
    const w=width(z)-.24;
    box([0,2.544,z],[2*w,.24,.25],walnut);
    box([0,2.425,z],[2*w,.036,.13],oak);
    for(const s of both){
      box([s*w,1.22,z],[.175,2.44,.218],walnut);
      bar([s*(w-.61),2.51,z],[s*w,1.87,z],.085,oak,6);
    }
  }
  for(const [w,h,c] of [[4.41,.006,shadow],[4.29,.012,honey],[4.24,.018,red],[3.91,.024,honey],[3.87,.03,0xb52c56]]) {
    box([0,h,-12],[w,.006,w+.61],c);
  }
  for(const s of both)for(const d of both)box([s*1.96,.041,-12+d*2.27],[.165,.008,.165],honey,PI/4);
  // Chart table and carved chair.
  for(const x of [-1.25,1.25])for(const z of [-12.64,-11.49]){
    box([x,.48,z],[.152,.83,.152],walnut);
    box([x,.11,z],[.217,.16,.217],brass);
    box([x,.75,z],[.19,.084,.19],gold);
  }
  box([0,.84,-12.065],[2.77,.16,1.41],dark);
  box([0,.911,-12.065],[2.86,.05,1.49],gold);
  box([0,.964,-12.065],[2.94,.085,1.55],oak);
  for(const s of both){
    box([s*.398,.44,-13.93],[.103,.81,.108],walnut);
    box([s*.398,.836,-14.5],[.103,1.63,.108],walnut);
    oval([s*.398,1.672,-14.5],[.082,.1,.082],gold,8);
    box([s*.398,.825,-14.215],[.14,.074,.70],leather);
  }
  box([0,.539,-14.224],[.91,.138,.76],walnut);
  box([0,.649,-14.224],[.76,.11,.62],red);
  box([0,1.08,-14.50],[.76,.981,.112],walnut);
  box([0,1.10,-14.44],[.688,.85,.063],shadow);
  heart([0,1.223,-14.37],.414,gold,0);
  // A parchment map, relief islands, route, compass rose and rolled charts.
  box([-.09,1.016,-12.04],[1.55,.014,1.067],0xe9c579);
  box([-.09,1.026,-12.04],[1.49,.008,1.01],0xf5dfaa);
  for(const [x,z,r] of [[-.62,-12.26,.126],[-.53,-12.15,.095],[-.34,-11.8,.061],[.08,-12.21,.09],[.39,-11.92,.1],[.47,-11.81,.06]]){
    oval([x,1.03,z],[r,.009,r*.8],0x769a76,8);
  }
  for(let i=0;i<22;i++) {
    const u=i/21;
    box([-.64+u,1.04,-12.04+.103*cos(8*u)],[.029,.006,.012],red,Math.atan(.82*sin(8*u)));
  }
  for(let i=0;i<4;i++)box([.432,1.042,-12.326],[i%2?.15:.235,.003,.012],brass,i*PI/4);
  for(const x of [-.953,-1.03]) {
    bar([x,1.063,-12.43],[x,1.063,-11.69],.058,ivory,12);
    bar([x,1.063,-12.08],[x,1.063,-12.02],.061,red,12);
  }
  // Ship's log and navigational globe.
  const bindings=[0x23576c,0x812d46,0x4c5d46,0xa14534,0x684061];
  for(let i=0;i<3;i++) {
    box([.975,1.066+i*.11,-11.658],[.446,.1,.318],bindings[i],i*.146);
    box([.975,1.066+i*.11,-11.658],[.414,.066,.328],ivory,i*.146);
  }
  bar([1.018,1.01,-12.30],[1.018,1.14,-12.30],.19,brass,12,.056);
  oval([1.018,1.414,-12.30],[.235,.235,.235],0x3486a3,18);
  add(new T.TorusGeometry(.282,.018,6,24),gold,[1.018,1.414,-12.3]);
  for(let i=0;i<5;i++){
    const a=PI*.4*i;
    const g=new T.SphereGeometry(1,8,6).scale(.095,.064,.021).rotateY(a);
    add(g,0x93af77,[1.018+.222*sin(a),1.414+.053*sin(a*2),-12.3+.222*cos(a)]);
  }
  // Port bookcase with individually bound volumes.
  box([-3.53,1.05,-11.52],[.115,2.1,2.43],dark);
  for(const z of [-12.735,-10.305])box([-3.31,1.075,z],[.567,2.15,.073],walnut);
  for(let shelf=0;shelf<=4;shelf++) {
    const y=.16+.5*shelf;
    box([-3.306,y,-11.52],[.619,.077,2.54],shelf===4?brass:oak);
    if(shelf===4)break;
    for(let i=0;i<16;i++){
      const h=.294+.122*(.5+.5*cos(i*2.8+shelf*17));
      const z=-12.598+i*.144;
      box([-3.27,y+.039+h/2,z],[.37,h,.132],bindings[(i*3+shelf)%5]);
      for(const dh of [.084,h-.03])box([-3.081,y+dh,z],[.018,.021,.129],gold);
    }
  }
  // Brass strapped chest near the opposite wall.
  box([3.06,.349,-11.66],[.82,.69,1.56],walnut);
  for(let i=0;i<5;i++)box([2.645,.082+i*.133,-11.66],[.017,.12,1.544],oak);
  bar([3.06,.678,-12.44],[3.06,.678,-10.88],.421,oak,18);
  for(const z of [-12.26,-11.06]) {
    box([3.06,.349,z],[.864,.684,.107],brass);
    bar([3.06,.678,z-.055],[3.06,.678,z+.055],.445,brass,18);
  }
  box([2.619,.62,-11.66],[.07,.26,.23],gold);
  oval([2.58,.65,-11.66],[.026,.041,.041],dark,8);
  for(const x of [-2.46,2.46]){
    bar([x,2.60,-12.89],[x,2.12,-12.89],.027,iron);
    bar([x,1.80,-12.89],[x,2.095,-12.89],.157,0xffe799,8,.192);
    bar([x,2.095,-12.89],[x,2.205,-12.89],.232,brass,8,.048);
    bar([x,1.714,-12.89],[x,1.80,-12.89],.074,brass,8,.178);
    for(const s of both)for(const d of both)bar([x+s*.119,1.78,-12.89+d*.119],[x+s*.135,2.14,-12.89+d*.135],.014,walnut,5);
  }
  flush('Cabine de la capitaine',true);
  // Individually shaded planks with dark caulking between them.
  for(const [a,b,y] of [[-15,-8,2.7],[-8,11,0],[11,15.98,1.3]]) {
    const n=28;
    add(grid(1,64,(u,v)=>[(2*u-1)*width(a+(b-a)*v),y-.016,a+(b-a)*v]),walnut);
    for(let i=0;i<n;i++){
      let z0=a;
      while(z0<b) {
        const z1=Math.min(b,z0+(z0===a?1.52+i%3*1.41:4.23));
        const c=[0xc67949,0xcb7f49,0xce8551,0xd18c52,0xc17a44][(i*7+Math.round(z1*4)+100)%5];
        add(grid(1,Math.ceil((y===0?1.5:3.3)*(z1-z0)),(u,v)=>{
          const z=z0+.007+v*(z1-z0-.014),w=width(z);
          return [(2*((i+.021+.958*u)/n)-1)*w,y,z];
        }),c);
        z0=z1;
      }
    }
    for(const s of both) {
      const n=Math.ceil((b-a)/.66);
      for(let j=0;j<=n;j++) {
        const z=a+j*(b-a)/n,x=s*(width(z)-.10);
        bar([x,y,z],[x,y+1,z],j%4===0?.092:.051,ivory,6);
        if(j%4===0)oval([x,y+1.04,z],[.122,.13,.122],honey,7);
      }
      for(const h of [.46,1])tube(line(a,b,36,z=>[s*(width(z)-.10),y+h,z]),h>.5?.096:.064,h>.5?red:ivory);
    }
    if(y>0){
      const z=y>2?b:a,w=width(z)-1.74;
      for(let i=-5;i<=5;i++)bar([i*w/5,y,z],[i*w/5,y+.95,z],.055,ivory);
      for(const h of [.48,.95])bar([-w,y+h,z],[w,y+h,z],h>.5?.085:.047,h>.5?red:ivory);
    }
  }
  for(let i=-5;i<=5;i++)bar([i*.573,2.7,-15],[i*.573,3.7,-15],.059,ivory);
  for(const h of [3.18,3.70])bar([-2.86,h,-15],[2.86,h,-15],.088,h>3.5?red:ivory);
  flush('Ponts et bastingages',true);

  // Spoked helm.
  for(const z of [-9.73,-9.33])bar([0,2.7,z],[0,3.77,z],.16,walnut);
  bar([0,3.72,-9.82],[0,3.72,-8.95],.154,gold,10);
  for(const r of [.49,.54])add(new T.TorusGeometry(r,.037,6,36),r>.5?gold:walnut,[0,3.72,-9.11]);
  for(let i=0;i<10;i++){
    const th=i*PI/5;
    const p=(r:number):XYZ=>[r*cos(th),3.72+r*sin(th),-9.11];
    bar(p(0),p(.73),.035,walnut);bar(p(.58),p(.73),.053,leather);
    oval(p(.73),[.046,.046,.046],gold,6);
  }
  for(const [x,z,r] of [[2.3,5.45,.4],[-3,1.87,.37],[-2.28,1.73,.34],[2.1,-6.81,.42],[-2.62,-6.9,.36],[3.25,4.85,.33]]) {
    for(const s of both)bar([x,r*1.32,z],[x,r*1.32*(1+s),z],r,oak,14,r*.875);
    for(const h of [.16,.72,1.92,2.48])bar([x,r*h-.034,z],[x,r*h+.034,z],r*(h<.2||h>2.4?.915:.985),iron,14);
  }
  for(const [x,z] of [[-3.68,1.34],[3.09,-.9],[2.71,5.84],[-3.44,-4.35]]) {
    for(const s of both) {
      box([x+s*.2,.36,z],[.17,.77,.21],walnut); box([x+s*.2,.73,z],[.19,.07,.22],gold);
      for(let i=0;i<4;i++)add(new T.TorusGeometry(.144,.035,5,12).rotateX(PI/2),0xd39958,[x+s*.2,.38+i*.067,z]);
    }
    box([x,.377,z],[.94,.127,.146],oak);
  }
  flush('Barre et accastillage');

  // Small contact shadows survive when the headset has real-time shadows off.
  const shade=document.createElement('canvas');shade.width=shade.height=96;
  const pen=shade.getContext('2d')!,shadeRamp=pen.createRadialGradient(48,48,0,48,48,48);
  shadeRamp.addColorStop(0,'rgba(63,21,17,.67)');
  shadeRamp.addColorStop(.53,'rgba(62,23,17,.36)');
  shadeRamp.addColorStop(1,'rgba(64,26,17,0)');
  pen.fillStyle=shadeRamp;pen.fillRect(0,0,96,96);
  const patches:T.BufferGeometry[]=[];
  function ground(x:number,y:number,z:number,w:number,d:number){
    patches.push(new T.PlaneGeometry(w,d).rotateX(-PI/2).translate(x,y+.009,z));
  }
  for(const [x,z] of [[2.3,5.45],[-3,1.87],[-2.28,1.73],[2.1,-6.81],[-2.62,-6.9],[3.25,4.85],[0,-.75],[0,9.9]])
    ground(x,0,z,1.46,1.31);
  for(const x of [-3.6,3.6])ground(x,0,-6.44,2.4,4.3);
  ground(0,2.70,-10.6,1.5,1.4);ground(0,2.70,-9.41,1.4,1.1);
  ground(0,.033,-12,4.21,2.44);ground(0,.033,-14.21,1.41,1.09);
  ground(3,0,-11.65,1.56,2.5);ground(-3.2,0,-11.52,1.46,3.31);
  ground(.91,1.012,-12.24,.6,.51);ground(.93,1.012,-11.65,.78,.62);
  const soft=new T.CanvasTexture(shade);soft.colorSpace=T.SRGBColorSpace;
  const shadowMesh=new T.Mesh(mergeGeometries(patches),new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false}));
  shadowMesh.name='Ombres de contact';group.add(shadowMesh);
  patches.forEach(p=>p.dispose());

  // Duck figurehead. A swept neck connects to the stem below the rail.
  const neck=new T.CatmullRomCurve3([
    new T.Vector3(0,-2.36,14.31),new T.Vector3(0,-.52,15.78),
    new T.Vector3(0,1.42,16.42),new T.Vector3(0,3.54,16.22),new T.Vector3(0,4.52,16.59),
  ]);
  add(grid(24,22,(u,v)=>{
    const p=neck.getPoint(v),dir=neck.getTangent(v),r=.62+.82*pow(1-v,3)+.39*pow(v,5);
    return [r*cos(2*PI*u),p.y+dir.z*r*sin(2*PI*u),p.z-dir.y*r*sin(2*PI*u)];
  }),shell);
  oval([0,4.55,16.73],[1.28,1.29,1.43],shell,28);
  for(const s of both) {
    const yaw=s*(PI/2-.50);
    heart([s*1.059,4.72,17.33],.815,cherry,yaw,.11);
    oval([s*1.181,4.90,17.369],[.048,.074,.070],shell);
    oval([s*1.12,4.19,17.27],[.055,.084,.206],peach);
    for(let i=0;i<3;i++) {
      const z=15.28-i*.63;
      const g=new T.SphereGeometry(1,15,9).scale(.35,.52,1.91-i*.20);
      g.rotateX(.48+i*.09).rotateY(-s*.40);
      add(g,ivory,[s*(1.60+i*.40),.31-i*.47,z]);
    }
  }
  // Rounded upper and lower bill, smile and nostrils.
  for(const [h,c,up] of [[-.08,0xffa41b,-.23],[0,0x9d542b,-.071],[.012,0xffc42b,.36]]) {
    add(grid(26,14,(u,v)=>{
      const s=cos(2*PI*u),d=sin(2*PI*u);
      const w=(.82-.24*sin(v*PI))*Math.sqrt(1-pow(v,5));
      return [s*w,4.16+h+.09*pow(v,3)+d*w*(d>0?Math.max(.05,up):Math.max(.04,-up)),17.69+v*1.80];
    }),c);
  }
  for(const s of both)oval([s*.31,4.363,18.42],[.073,.028,.11],0xc27622);
  flush('Figure de proue');

  // Sail graphics are made once. Repeating seams and a double hem follow the cloth UVs.
  function paint(flag:boolean) {
    const plane=document.createElement('canvas');
    plane.width=flag?512:1024;plane.height=flag?352:896;
    const c=plane.getContext('2d')!,w=plane.width,h=plane.height;
    c.translate(w*.5,h*.5);
    const dot=(x:number,y:number,r:number)=>{
      c.beginPath();c.arc(x,y,r,0,PI*2);c.fill();
    };
    c.fillStyle=flag?'#241f35':'#fff9e9';c.fillRect(-w/2,-h/2,w,h);
    if(flag){
      c.fillStyle='#fffaee';
      for(const d of both) {
        c.save();c.rotate(d*.68);c.fillRect(-185,-10,370,20);
        for(const s of both)for(const e of both)dot(s*178,e*11,15);
        c.restore();
      }
      // Skull facing the hoist, heart on its temple.
      c.beginPath();c.ellipse(6,-18,108,91,0,0,PI*2);c.fill();
      c.fillRect(-86,10,113,54);
      for(let i=0;i<5;i++)c.fillRect(-86+i*23,60,20,27);
      c.fillStyle='#241f35';dot(-65,-14,22);dot(-94,20,9);
      c.translate(36,-27);c.scale(.21,.21);
    }else{
      for(let i=-5;i<=5;i++) {
        c.fillStyle='#d5bc952f';c.fillRect(i*w/12-2,-h/2,4,h);
        c.fillStyle='#fffef4';c.fillRect(i*w/12+2,-h/2,5,h);
      }
      c.strokeStyle='#cfae7e';c.lineWidth=2;
      for(const m of [14,22])c.strokeRect(-w/2+m,-h/2+m,w-m*2,h-m*2);
      c.translate(0,-10);
    }
    c.fillStyle=flag?'#ff477c':'#f54576';
    c.beginPath();c.moveTo(0,-144);
    c.bezierCurveTo(-107,-345,-391,-203,-259,0);
    c.bezierCurveTo(-219,69,-90,164,0,265);
    c.bezierCurveTo(90,164,219,69,259,0);
    c.bezierCurveTo(391,-203,107,-345,0,-144);c.closePath();c.fill();
    const tex=new T.CanvasTexture(plane);
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    return new T.MeshLambertMaterial({map:tex,side:T.DoubleSide});
  }
  const mainCloth=paint(false),pennant=paint(true);
  function sail(z:number,y:number,b:number,w:number,yaw:number) {
    // Surface coordinates run port to starboard and foot to head, with curved leeches.
    const plan=(x:number,h:number,bow:number):XYZ=>[x*cos(yaw)+sin(yaw)*bow,h,z+bow*cos(yaw)-sin(yaw)*x];
    function cloth(u:number,v:number):XYZ {
      const t=2*u-1, arch=1-t*t;
      const width=w*.5*(1-.056*v-.065*sin(PI*v));
      const billow=Math.pow(sin(PI*v),.86)*(.8+.2*arch)*w*.193;
      const folds=(.03*sin(u*PI*12)+.016*cos(u*PI*20))*(.5+.5*cos(PI*v*2));
      return plan(width*t,b+v*(y-b)+arch*(1-v)*.58,.44+billow+folds+.42*(1-v));
    }
    const mesh=new T.Mesh(grid(26,16,cloth),mainCloth);
    mesh.castShadow=mesh.receiveShadow=true;mesh.name='Voile au cœur';group.add(mesh);
    const half=w*.525;
    bar(plan(-half,y,.37),plan(half,y,.37),.125,oak,10);
    for(const s of both){
      bar(plan(s*(half-.36),y,.37),plan(s*half,y,.37),.142,walnut,8);
      bar(plan(s*(half-.17),y,.37),plan(s*(half-.09),y,.37),.148,honey,8);
      const k=(s+1)/2;
      tube(line(0,1,18,v=>cloth(k,v)),.038,0xd1a775,5);
      bar(plan(s*half,y,.37),[0,y+1.23,z],.028,rope,5);
      if(b<10){
        const zz=z+.88;
        bar(cloth(k,0),[s*(width(zz)-.2),z<-8?3.7:1,zz],.036,rope,5);
        bar(plan(s*half,y,.37),[s*(width(z-2.95)-.09),z<-8?3.7:1,z-2.95],.031,rope,5);
      }else bar(cloth(k,0),plan(s*(half+.52),b-.6,.37),.036,rope,5);
    }
    tube(line(0,1,22,u=>cloth(u,0)),.037,0xd1a775,5);
    for(let i=0;i<=12;i++)bar(cloth(i/12,1),plan((i/12-.5)*w*.945,y+.125,.30),.038,rope,5);
  }
  function flag(z:number,h:number,len:number) {
    const g=grid(16,6,(u,v)=>[u,h+(v-1)*len*.61,z-u*len]);
    const mesh=new T.Mesh(g,pennant);
    mesh.name='Pavillon';group.add(mesh);
    flags.push(t=>{
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i),f=5.8*u-3.2*t+v*1.32+z;
        p.setXYZ(i,len*u*(.086*sin(f)-.12),h+(v-1)*len*.61+u*(.24*cos(f)+.2*u),z-u*len);
      }
      p.needsUpdate=true;g.computeVertexNormals();
    });
  }
  for(const [z,y,b,w,yaw] of [[-10.6,13.2,5.6,10.6,.37],[-.75,14.1,4.15,13.1,.50],[9.9,12.7,4.15,10.8,.61]]) {
    const foot=z<-8?2.7:0,cap=z===-.75?22.9:y+3.06;
    bar([0,foot,z],[0,cap,z],.326,oak,16,.105);
    for(const h of [foot+.19,foot+.64,foot+2.6,y-1.11,y+.52,cap-.33]){
      const r=h<foot+1?.417:.361-.206*(h-foot)/(cap-foot);
      bar([0,h-.108,z],[0,h+.108,z],r,walnut,12);
      bar([0,h+.066,z],[0,h+.111,z],r+.023,gold,12);
    }
    oval([0,cap+.08,z],[.18,.18,.18],honey);
    if(z===-.75){
      bar([0,y+.34,z],[0,y+1.21,z],.71,oak,18,1.11);
      for(const dy of [.4,1.16])bar([0,y+dy,z],[0,y+dy+.077,z],.584+.506*dy,brass,18);
      sail(z,20.01,14.94,8.34,.50);
    }
    for(const s of both) {
      // Ratlines between the four shrouds on each beam.
      function shroud(i:number,f:number):XYZ {
        const zz=z-3.68+i*.555;
        return [s*((width(zz)-.05)*(1-f)+f*.21),foot+1+(y-foot-.77)*f,zz+(z-zz)*f];
      }
      for(let i=0;i<=3;i++) {
        bar(shroud(i,0),shroud(i,1),.039,rope,5);oval(shroud(i,.016),[.093,.138,.093],walnut,7);
      }
      for(let j=1;j*.495<(y-foot)*.83;j++) {
        const f=j*.495/(y-foot);
        bar(shroud(0,f),shroud(3,f),.021,rope,4);
      }
    }
    sail(z,y,b,w,yaw);
    flag(z,cap-.32,z===-.75?3.78:2.99);
  }
  const stays:XYZ[]=[[0,3.65,-14.8],[0,14.57,-10.6],[0,20.74,-.75],[0,14.08,9.9]];
  for(let i=1;i<stays.length;i++){
    const a=stays[i-1],b=stays[i],m=V(a).lerp(V(b),.5);m.y-=.53;
    tube([a,m.toArray(),b],.035,rope,6,16);
  }
  flush('Mâts, vergues et gréement');
  const update=(t:number)=>{for(const animate of flags)animate(t)};
  update(0);
  return {group,update};
}
