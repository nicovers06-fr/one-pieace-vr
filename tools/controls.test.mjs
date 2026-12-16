// Run with Node.js 24. Simulates input events without impersonating a browser XR device.
import assert from 'node:assert/strict'
import { PerspectiveCamera, Group, EventDispatcher } from 'three'
import { navigation } from '../src/navigation.ts'
const nodes=new Map(), listeners=new Map()
function dom(){
  return {
    children:[],firstElementChild:{style:{}},classList:{contains:()=>false},
    append(node){this.children.push(node)},
    setPointerCapture(){},getBoundingClientRect:()=>({x:0,y:0,width:100,height:100}),
  }
}
globalThis.innerWidth=1360;globalThis.innerHeight=768
globalThis.document={
  createElement:()=>dom(),
  getElementById(id){if(!nodes.has(id))nodes.set(id,dom());return nodes.get(id)},
}
globalThis.window={addEventListener:(k,fn)=>listeners.set(k,fn)}
globalThis.requestAnimationFrame=f=>f()
const xr=new EventDispatcher(),player=new Group(),camera=new PerspectiveCamera()
const world={camera,player,renderer:{xr,domElement:dom()}}
player.add(camera)
let toggles=0,restarts=0
const step=navigation(world,{toggle(){toggles++},replay(){restarts++},clean(){},close(){}})
const point=()=>player.position.clone()
const advance=()=>step(.05)
const before=point()
const pad=nodes.get('pad')
pad.onpointerdown({pointerId:1,clientX:50,clientY:0})
advance();assert.ok(point().z<before.z)
pad.onlostpointercapture()
const stopped=point();advance();assert.deepEqual(point(),stopped)
nodes.get('rise').onpointerdown({pointerId:2});advance()
assert.ok(point().y>stopped.y)
nodes.get('rise').onlostpointercapture()
const gamepad=()=>({axes:[0,0,0,0],buttons:Array.from({length:6},()=>({pressed:false}))})
const l=gamepad(),r=gamepad()
world.session={inputSources:[{handedness:'left',gamepad:l},{handedness:'right',gamepad:r}]}
xr.dispatchEvent({type:'sessionstart'})
camera.position.set(.1,1.66,0);camera.rotation.set(0,0,0)
assert.equal(restarts,1);assert.equal(player.position.y,0)
l.axes[3]=-1;advance();assert.ok(point().z<before.z);l.axes[3]=0
r.axes[3]=-1;advance();assert.ok(point().y>0);r.axes[3]=0
const eye=camera.getWorldPosition(point())
r.axes[2]=1;advance();advance()
assert.ok(Math.abs(player.rotation.y+Math.PI/6)<1e-6)
assert.ok(camera.getWorldPosition(point()).distanceTo(eye)<1e-6)
r.axes[2]=0;advance()
function tap(pad,n){pad.buttons[n].pressed=true;advance();advance();pad.buttons[n].pressed=false;advance()}
tap(r,4);assert.equal(toggles,1)
tap(r,5);assert.equal(restarts,2)
const positions=new Set()
for(let i=0;i<7;i++){tap(l,4);positions.add(point().toArray().join())}
assert.equal(positions.size,7)
tap(l,4);tap(l,5);assert.equal(point().z,before.z)
world.session=undefined
xr.dispatchEvent({type:'sessionend'})
assert.deepEqual(point(),before)
console.log('OK · joystick, altitude, XR A/B/X/Y, 7 emplacements, pivot et sortie de session')

