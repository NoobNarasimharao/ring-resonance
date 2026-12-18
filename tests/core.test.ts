import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cutoff } from '../src/audio/ProgressiveFilter'
import { peaks } from '../src/audio/WaveformGenerator'
import { defaults, segment } from '../src/types'
import { Ball } from '../src/physics/Ball'
import { Ring } from '../src/physics/Ring'
import { wall, collide } from '../src/physics/CollisionDetector'
import { PhysicsEngine, progress, STEP } from '../src/physics/PhysicsEngine'
import { ParticleSystem } from '../src/rendering/ParticleSystem'
const energy = { level: 0.55, mid: 0.5, high: 0.42, bass: 0.8, peak: 0.3 }

test('30, 35, 40, short clips and end constraints', () => {
  for (const length of [30, 35, 40])
    assert.deepEqual(segment(120, 118, length), { start: 120 - length, length })
  assert.deepEqual(segment(12), { start: 0, length: 12 })
  assert.deepEqual(segment(38, -1, 47), { start: 0, length: 38 })
})
test('waveform includes the last channel and last sample', () => {
  const samples = [new Float32Array([0.25, 0, 0]), new Float32Array([0, 0, -1])]
  assert.deepEqual(
    [
      ...peaks({
        length: 3,
        duration: 1,
        numberOfChannels: 2,
        getChannelData: (c: number) => samples[c],
      } as AudioBuffer),
    ],
    [0.5, 0, 1],
  )
})
test('five lowpass anchors and geometric interpolation', () => {
  assert.deepEqual(
    [0, 0.25, 0.5, 0.75, 1].map((t) => cutoff(t, 24000)),
    [220, 800, 2500, 8000, 24000],
  )
  assert.ok(Math.abs(cutoff(0.375, 24000) - Math.sqrt(800 * 2500)) < 0.001)
})
test('arc reflection, open gap, round tip and core collision', () => {
  const r = new Ring(0, 4),
    b = new Ball()
  r.angle = 0
  b.x = 180
  b.y = 0
  b.vy = 0
  assert.equal(collide(b, r, 1, 0), false)
  r.angle = 0.52
  assert.equal(collide(b, r, 1, 0.5), true)
  assert.ok(b.vx < 0)
  b.x = 180
  b.vx = 200
  r.angle = Math.PI
  assert.equal(collide(b, r, 1, 0), true)
  assert.equal(b.vx, -200)
  b.x = 141
  assert.equal(wall(b, 137), true)
  assert.equal(b.vx, 200)
})
test('high speed is subdivided, cannot pass through a solid arc', () => {
  const world = new PhysicsEngine(() => {})
  const s = { ...defaults, speed: 24 }
  world.advance(0, s, energy, 0)
  world.rings[0].angle = Math.PI
  world.impulse(900, 0)
  world.advance(STEP, s, energy, 0.5)
  assert.ok(world.hits > 0)
  assert.equal(world.passes, 0)
  assert.ok(Math.hypot(world.ball.x, world.ball.y) < 184)
})
test('gap passage credited once, then sustained collisions stay bounded', () => {
  let count = 0
  const world = new PhysicsEngine((k) => {
    if (k === 'pass') count++
  })
  world.advance(0.1, { ...defaults, speed: 1.5 }, energy, 0)
  assert.equal(count, 1)
  for (let i = 0; i < 4800; i++) {
    world.advance(STEP, defaults, energy, i / 4800)
    const d = Math.hypot(world.ball.x, world.ball.y)
    assert.ok(d >= world.core + world.ball.radius - 0.001 && d <= 451.001)
  }
  assert.ok(world.passes > 1)
  assert.equal(count, world.passes)
})
test('time and event progress is monotone, clear before zero, reaches zero even without passes', () => {
  for (const duration of [1, 30, 35, 40]) {
    let prev = 2000
    for (let i = 0; i <= 1000; i++) {
      const p = progress((duration * i) / 1000, duration, Math.floor(i / 120), Math.floor(i / 13), 2000)
      assert.ok(p.counter <= prev && p.counter >= 0)
      prev = p.counter
    }
    assert.equal(prev, 0)
    assert.equal(progress(duration * 0.92, duration, 0, 0, 2000).clarity, 1)
    assert.equal(progress(duration, duration, 0, 0, 2000).counter, 0)
    assert.ok(
      progress(1, duration + 2, 1, 0, 2000).counter < progress(1, duration + 2, 0, 0, 2000).counter,
    )
  }
})
test('particle pool bounds allocations even for large bursts', () => {
  const p = new ParticleSystem()
  const first = p.pool[0]
  p.burst(2, 4, 3000, '#ffffff', 2, true)
  assert.equal(p.pool.length, 1600)
  assert.equal(p.pool[0], first)
  assert.ok(p.pool.every((x) => x.life > 0))
})
