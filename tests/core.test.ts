import { test } from 'node:test'
import assert from 'node:assert/strict'
import { palette } from '../src/audio/Artwork'
import { peaks } from '../src/audio/WaveformGenerator'
import { defaults as packedDefaults, segment } from '../src/types'
import { Ball } from '../src/physics/Ball'
import { Ring } from '../src/physics/Ring'
import { collide } from '../src/physics/CollisionDetector'
import { PhysicsEngine, motionGain, angleDiff, OUTER, STEP } from '../src/physics/PhysicsEngine'
import { ParticleSystem } from '../src/rendering/ParticleSystem'

const defaults = { ...packedDefaults, rings: 7 }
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
test('dominant and contrasting image colors use opaque samples', () => {
  assert.deepEqual(
    palette(new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 255, 255, 0, 0])),
    ['#ff0000', '#0000ff'],
  )
})
test('empty center, open gap, capped tip and solid arc reflection', () => {
  const b = new Ball(),
    r = new Ring(184, 6, 0, 0)
  assert.equal(Math.hypot(b.x, b.y), 0)
  b.x = 181
  b.vy = 0
  assert.equal(collide(b, r, 1, 0), false)
  r.angle = 0.52
  assert.equal(collide(b, r, 1, 0.4), true)
  assert.ok(b.vx < 0)
  r.angle = Math.PI
  b.x = 180
  b.vx = 200
  assert.equal(collide(b, r, 1, 0), true)
  assert.equal(b.vx, -200)
})
test('fast approach to a solid arc cannot tunnel', () => {
  const s = { ...defaults, speed: 32 }
  const w = new PhysicsEngine(s, 30, undefined, 0)
  w.ball.x = w.rings[0].radius - 22
  w.rings[0].angle = Math.PI
  w.advance(STEP, s)
  assert.ok(w.hits > 0)
  assert.ok(w.radial < w.rings[0].radius)
  assert.equal(w.cleared, 0)
})
test('gain follows radius, collision suppression, release, and final full volume', () => {
  const gain = (x: number, p = 0, i = 0) => motionGain(x, p, i, 7, defaults)
  assert.equal(gain(0), defaults.startVolume)
  assert.ok(gain(260) > gain(240))
  assert.ok(gain(260, 0.7) < gain(260, 0.3))
  for (let i = 1; i <= 7; i++) {
    const r = OUTER - (7 - i) * defaults.spacing
    assert.ok(gain(r, 0.02, i) > gain(r, 0.45, i - 1))
  }
  assert.equal(gain(OUTER, 0.9, 7), 1)
})
test('a real collision lowers gain, pressure recovers and pausing advances nothing', () => {
  const w = new PhysicsEngine(defaults, 30, undefined, 0)
  w.ball.x = w.rings[0].radius - 11
  w.rings[0].angle = Math.PI
  w.advance(STEP, defaults)
  const pressure = w.pressure
  assert.ok(pressure > 0.3)
  const gain = w.gain
  w.advance(STEP, defaults)
  assert.equal(w.gain, gain)
  w.advance(0.18, defaults)
  assert.ok(w.pressure < pressure)
  assert.equal(w.cleared, 0)
})
test('escape is ordered, only through a gap, and cleared rings stay gone on inward flights', () => {
  for (const duration of [30, 35, 40]) {
    for (let run = 0; run < 12; run++) {
      const w = new PhysicsEngine(defaults, duration, undefined, run / 12)
      let escaped = 0,
        returns = 0,
        last = 0
      for (let tick = 1; tick <= duration * 120; tick++) {
        w.advance(tick * STEP, defaults, 0.35)
        if (w.cleared > escaped) {
          assert.equal(w.cleared, escaped + 1)
          const r = w.rings[escaped++]
          assert.ok(
            Math.abs(angleDiff(Math.atan2(w.ball.y, w.ball.x) - r.angle)) <
              (defaults.gap * Math.PI) / 360,
          )
          assert.ok(w.radial >= r.radius + w.ball.radius + r.thickness / 2)
        }
        if (escaped > last && w.radial < w.rings[escaped - 1].radius * 0.55) {
          returns++
          last = escaped
        }
        assert.equal(w.cleared, escaped)
      }
      assert.ok(returns >= 3)
      assert.equal(w.gain, 1)
      assert.equal(escaped, defaults.rings)
      assert.ok(w.lastEscape / duration >= 0.85 && w.lastEscape / duration <= 0.9)
    }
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
test('all 2,000 packed rings touch and every escape has geometric clearance', () => {
  const s = packedDefaults
  for (const duration of [30, 35, 40]) {
    let escapes = 0,
      deepReturns = 0,
      retreating = false
    const w = new PhysicsEngine(
      s,
      duration,
      (k) => {
        if (k === 'hit') {
          retreating = w.cleared > 0
          return
        }
        const r = w.rings[escapes++]
        const a = angleDiff(Math.atan2(w.ball.y, w.ball.x) - r.angle)
        assert.ok(Math.abs(a) < (s.gap * Math.PI) / 360)
        assert.ok(w.radial >= r.radius + w.ball.radius + r.thickness / 2 - 1e-7)
      },
      0.41,
    )
    assert.equal(w.rings.length, 2000)
    for (let i = 1; i < s.rings; i++) {
      const ring = w.rings[i],
        previous = w.rings[i - 1]
      assert.ok(
        Math.abs(ring.radius - previous.radius - (previous.thickness + ring.thickness) / 2) < 1e-9,
      )
    }
    for (let i = 0; i <= duration * 60; i++) {
      w.advance(i / 60, s, 0.32 + 0.28 * Math.sin(i * 0.12))
      if (retreating && w.radial < w.rings[w.cleared - 1].radius * 0.55) {
        deepReturns++
        retreating = false
      }
      assert.equal(w.cleared, escapes)
    }
    assert.ok(deepReturns >= 10)
    assert.equal(escapes, 2000)
    assert.ok(w.hits > 0)
    assert.equal(w.gain, 1)
    assert.ok(w.lastEscape / duration > 0.85 && w.lastEscape / duration < 0.9)
  }
})
test('fast and narrow packed openings allow rebounds without overlapping tip impulses', () => {
  for (const [rings, speed, seed] of [
    [2000, 1.6, 12 / 300],
    [3000, 1, 13 / 24],
    [40, 1.6, 16 / 300],
    [10, 0.6, 5 / 300],
  ]) {
    const s = { ...packedDefaults, rings, speed, gap: 34 }
    const w = new PhysicsEngine(s, 30, undefined, seed)
    let bounces = 0,
      previous = w.radial
    for (let tick = 0; tick < 3600 && !w.finished; tick++) {
      w.advance(tick * STEP, s, 0.3 + 0.25 * Math.sin(tick * 0.008))
      // A single substep must not launch the ball through the layer stack.
      assert.ok(Math.abs(w.radial - previous) < 25)
      if (w.time === w.lastHit && w.ball.x * w.ball.vx + w.ball.y * w.ball.vy < 0) bounces++
      previous = w.radial
    }
    assert.ok(bounces >= 5)
    assert.equal(w.cleared, rings)
  }
})
