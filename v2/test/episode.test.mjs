import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { at, clock, duration, shots } from '../src/timeline.ts'
import { createScore } from '../src/score.ts'

test('15 contiguous chapters, with each cut belonging to the next chapter', () => {
  assert.equal(shots.length, 15)
  assert.equal(new Set(shots.map(s => s.id)).size, shots.length)
  let end = 0
  for (const [index, shot] of shots.entries()) {
    assert.equal(shot.index, index)
    assert.ok(shot.title.trim())
    assert.equal(shot.start, end)
    assert.ok(shot.duration > 0)
    end += shot.duration
    assert.equal(shot.end, end)
    const first = at(shot.start)
    assert.equal(first.shot.id, shot.id)
    assert.equal(first.local, 0)
    assert.equal(first.progress, 0)
    assert.equal(at(end - 0.001).shot.id, shot.id)
  }
  assert.equal(end, duration)
  assert.equal(duration, 182)
  assert.equal(clock(duration), '3:02')
  assert.equal(clock(59.999), '0:59')
  assert.equal(clock(60), '1:00')
})

test('seeks clamp to the first and last frames, including invalid input', () => {
  for (const time of [-1, -Infinity, Infinity, NaN]) assert.deepEqual(at(time), at(0))
  assert.deepEqual(at(duration + 60), at(duration))
  const last = at(duration)
  assert.equal(last.shot.id, 'horizon')
  assert.equal(last.progress, 1)
  assert.equal(last.local, last.shot.duration)
  assert.equal(last.line, last.shot.lines.at(-1))
})

test('all 40 lines are reachable in order and remain readable until the next cue', () => {
  let count = 0
  for (const shot of shots) {
    const span = shot.duration / shot.lines.length
    assert.ok(span >= 3, shot.id)
    for (const [i, line] of shot.lines.entries()) {
      assert.ok(line.trim(), shot.id)
      const start = shot.start + i * span
      assert.equal(at(start + 0.001).line, line)
      assert.equal(at(start + span - 0.001).line, line)
      count++
    }
  }
  assert.equal(count, 40)
})

test('every camera has two distinct viewpoints and a usable look direction', () => {
  for (const { id, view, near } of shots) {
    assert.notDeepEqual(view[0], near[0], id)
    for (const [eye, target, fov] of [view, near]) {
      for (const point of [eye, target]) {
        assert.equal(point.length, 3, id)
        assert.ok(point.every(Number.isFinite), id)
      }
      assert.ok(Math.hypot(eye[0] - target[0], eye[2] - target[2]) > 0, id)
      assert.ok(fov > 0 && fov < 180, id)
    }
  }
})

// Absolute times in deliberately non-chronological order exercise direct seeks.
const beats = [
  [154.83, 'launch', 0.53], [80.88, 'barrel', 0.42], [8.64, 'port', 0.72],
  [142.64, 'rebound', 0.47], [50.16, 'salon', 0.68], [77.24, 'barrel', 0.16],
  [78.92, 'barrel', 0.28], [80.04, 'barrel', 0.36], [82, 'barrel', 0.50],
]

test('direct seeks return the intended animation phase even after rewinding', () => {
  for (const [seconds, id, progress] of beats) {
    const frame = at(seconds)
    assert.equal(frame.shot.id, id)
    assert.ok(Math.abs(frame.progress - progress) < 1e-10, id)
    assert.ok(Math.abs(frame.local - progress * frame.shot.duration) < 1e-10, id)
  }
})

test('score schedules effects on their animation cues without duplicates and cancels on pause', t => {
  // Only record scheduled source times. No audio device or wall clock required.
  const sources = []
  const param = {
    setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    setValueCurveAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {},
  }
  const node = () => ({
    gain: param, frequency: param, pan: param, delayTime: param, detune: param, Q: param,
    connect(output) { return output }, disconnect() {}, setPeriodicWave() {},
    start(time) { this.startTime = time; sources.push(this) },
    stop(time) { this.stopTime = time },
  })
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'AudioContext', previous)
    else delete globalThis.AudioContext
  })
  globalThis.AudioContext = class {
    currentTime = 0
    state = 'running'
    createPeriodicWave() {}
    createBuffer() { return { duration: 1, getChannelData: () => new Float32Array(1) } }
    createGain = node
    createDelay = node
    createStereoPanner = node
    createOscillator = node
    createBufferSource = node
    createBiquadFilter = node
  }
  const score = createScore()
  score.enable(true)
  for (const [seconds, id] of beats) {
    const { progress, local } = at(seconds - 0.2)
    sources.length = 0
    score.update(id, progress, local, true)
    assert.ok(sources.some(s => Math.abs(s.startTime - 0.2) < 0.03), id)
    const queued = sources.length
    score.update(id, progress, local, true)
    assert.equal(sources.length, queued, id)
    score.update(id, progress, local, false)
    assert.ok(sources.every(s => s.stopTime < 0.1), id)
  }
  score.enable(false)
  sources.length = 0
  score.update('port', 0, 0, true)
  assert.equal(sources.length, 0)
})

for (const name of ['luffy', 'koby', 'alvida-v3', 'Lady-Mary', 'Miss-Love-Duck']) {
  test(`${name}.glb is a self-contained glTF 2 model with valid binary ranges`, async () => {
    const file = await readFile(new URL(`../public/models/${name}.glb`, import.meta.url))
    assert.equal(file.toString('ascii', 0, 4), 'glTF')
    assert.equal(file.readUInt32LE(4), 2)
    assert.equal(file.readUInt32LE(8), file.length)
    assert.equal(file.toString('ascii', 16, 20), 'JSON')
    const bin = 20 + file.readUInt32LE(12)
    assert.equal(bin % 4, 0)
    const model = JSON.parse(file.toString('utf8', 20, bin))
    assert.equal(model.asset.version, '2.0')
    assert.equal(file.toString('ascii', bin + 4, bin + 8), 'BIN\0')
    const byteLength = file.readUInt32LE(bin)
    assert.equal(bin + 8 + byteLength, file.length)
    assert.equal(model.buffers.length, 1)
    const [buffer] = model.buffers
    assert.equal(buffer.uri, undefined)
    assert.equal(Math.ceil(buffer.byteLength / 4) * 4, byteLength)
    for (const view of model.bufferViews) {
      assert.equal(view.buffer, 0)
      assert.ok((view.byteOffset ?? 0) + view.byteLength <= buffer.byteLength)
    }
    assert.ok(model.images.length && model.images.every(image => model.bufferViews[image.bufferView]))
    assert.ok(model.scenes[model.scene ?? 0].nodes.length > 0)
    assert.ok(model.meshes.some(mesh => mesh.primitives.some(p => model.accessors[p.attributes.POSITION]?.count > 0)))

    if (['luffy', 'koby', 'alvida-v3'].includes(name)) {
      const skin = model.skins[model.nodes.find(n => n.skin != null).skin]
      const joints = skin.joints.map(i => model.nodes[i].name)
      for (const joint of ['Hips', 'Head', 'LeftLowerArm', 'RightLowerArm', 'LeftHand', 'RightHand']) {
        assert.ok(joints.includes(joint), joint)
      }
    }
  })
}
