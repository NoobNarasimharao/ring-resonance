import { PackedField } from './PackedField'
import { Ball } from './Ball'
import { Ring } from './Ring'
import { collide } from './CollisionDetector'
import { clamp, type Settings } from '../types'

export type Impact = 'hit' | 'escape' | 'final'
export const STEP = 1 / 120
const TAU = Math.PI * 2
export const angleDiff = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const OUTER = 420

// Pressure is cumulative. Recovery and the release of accumulated pressure
// affect gain separately from the instantaneous radial position.
export function motionGain(
  radius: number,
  pressure: number,
  cleared: number,
  count: number,
  s: Settings,
) {
  if (cleared === count) return 1
  const x = clamp(radius / OUTER)
  const lift = 1 - (1 - x ** s.curve) * Math.exp((-0.62 * x * cleared) / count)
  return clamp((s.startVolume + (1 - s.startVolume) * lift) * (1 - 0.78 * pressure))
}

export class PhysicsEngine {
  ball = new Ball()
  rings: Ring[]
  packed?: PackedField
  time = 0
  cleared = 0
  pressure = 0
  hits = 0
  lastEscape = 0
  lastHit = -1
  pace = 0
  gain: number
  private through = false
  private lastWall = -1
  private due = 0
  private direction = 1
  private readonly scale: number
  constructor(
    s: Settings,
    public duration: number,
    private emit: (k: Impact, x: number, y: number) => void = () => {},
    seed = Math.random(),
  ) {
    const b = this.ball
    b.radius = s.radius
    const phase = seed * TAU
    b.vx = 320 * Math.cos(phase)
    b.vy = 320 * Math.sin(phase)
    if (s.rings >= 10) this.packed = new PackedField(s, duration, phase, OUTER)
    this.rings =
      this.packed?.rings ??
      Array.from(
        { length: s.rings },
        (_, i) =>
          new Ring(
            OUTER - (s.rings - 1 - i) * s.spacing,
            s.thickness,
            i,
            phase + 1.45 + Math.sin(phase * 3) * 0.8,
          ),
      )
    this.scale = Math.max(1, Math.min(18, 22 / duration))
    this.gain = s.startVolume
    this.schedule()
  }
  get finished() {
    return this.cleared === this.rings.length
  }
  get radial() {
    return Math.hypot(this.ball.x, this.ball.y)
  }
  private schedule() {
    const left = this.rings.length - this.cleared
    if (!left) return
    const budget = (0.878 * this.duration - this.time) / left
    // Redistribute spare time after a lucky escape. Account for the rolling pace.
    const bias = left > 1 ? clamp((budget - this.pace) * 0.08, -0.18, 0.18) : 0
    this.due = this.time + Math.max(0.06 / this.scale, budget + bias / this.scale)
  }
  impulse(x: number, y: number) {
    if (this.finished) return
    const b = this.ball,
      a = Math.atan2(y - b.y, x - b.x)
    const v = Math.hypot(b.vx, b.vy)
    b.vx = Math.cos(a) * v
    b.vy = Math.sin(a) * v
  }
  advance(elapsed: number, s: Settings, energy = 0) {
    // Absolute audio time avoids drift, including under slow rendering.
    const until = Math.min(elapsed, this.duration)
    while (!this.finished && this.time + STEP <= until + 1e-8) {
      this.time += STEP
      if (this.packed) {
        this.pressure *= Math.exp(-STEP * (this.time - this.lastHit < 0.08 ? 0.75 : 3.2))
        this.packed.step(
          this.ball,
          s,
          this.time,
          STEP,
          energy,
          (intensity) => {
            if (this.time - this.lastHit < 0.065 / this.scale) return
            this.lastHit = this.time
            this.hits++
            this.pressure = clamp(this.pressure + 0.13 + 0.21 * intensity)
            this.emit('hit', this.ball.x, this.ball.y)
          },
          () => {
            this.cleared++
            this.pace = this.pace * 0.8 + (this.time - this.lastEscape) * 0.2
            this.lastEscape = this.time
            this.pressure *= 0.986
            this.emit(this.finished ? 'final' : 'escape', this.ball.x, this.ball.y)
          },
        )
      } else this.step(s, energy)
    }
    this.gain = motionGain(this.radial, this.pressure, this.cleared, this.rings.length, s)
  }
  private step(s: Settings, energy: number) {
    const b = this.ball,
      r = this.rings[this.cleared],
      scale = this.scale
    const d = this.radial,
      theta = Math.atan2(b.y, b.x)
    const gap = (s.gap * Math.PI) / 180
    const radialSpeed = b.vx * Math.cos(theta) + b.vy * Math.sin(theta)
    const angular = (b.vy * Math.cos(theta) - b.vx * Math.sin(theta)) / Math.max(40, d)
    const remaining = (this.due - this.time) * scale
    const urgency = clamp((1.35 - remaining) / 1.1)
    const speed = (300 * s.speed + 30 * energy) * (1 + 0.25 * urgency) * scale
    const clearance = b.radius + r.thickness / 2
    const crossing = (Math.max(0, r.radius - d) + clearance) / Math.max(90, radialSpeed, speed * 0.64)
    const spin = s.rotation * (1 + 0.17 * energy) * (s.reduced ? 0.75 : 1)
    // Seek an intercept with the advancing ball. Hold a lead when well ahead
    // of pace and smoothly match angular velocity as the opening approaches.
    const lead = clamp(remaining - 0.16, 0, 1.5) * (gap * 0.5 + 0.86)
    const dir = Math.sign(r.spin)
    const offset = angleDiff(theta + dir * lead - r.angle)
    const assist =
      this.cleared === 0
        ? clamp((1.8 - remaining) * 1.1)
        : clamp((this.time - this.lastEscape) * scale * 2.4)
    const natural = r.spin * spin * scale
    const tracking = clamp(angular, -2.2 * scale, 2.2 * scale) + offset * (2.3 + urgency * 4) * scale
    const desired = natural + (clamp(tracking, -3.8 * scale, 3.8 * scale) - natural) * assist
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i]
      ring.flash *= Math.exp(-STEP * 6)
      if (i < this.cleared) continue
      let target = i === this.cleared ? desired : ring.spin * spin * scale
      // Separate adjacent openings before the next approach, avoiding a
      // stack of aligned gaps that can end a run almost immediately.
      if (i === this.cleared + 1) {
        const aim = angleDiff(r.angle + Math.sign(ring.spin) * 1.95 - ring.angle)
        target +=
          clamp(aim * 2 * scale + r.omega - target, -3 * scale, 3 * scale) *
          clamp((2.3 - remaining) / 1.4)
      }
      ring.omega += (target - ring.omega) * (1 - Math.exp(-STEP * scale * 9))
      if (i !== this.cleared) ring.angle += ring.omega * STEP
    }
    // A conservative bound includes the moving round endpoints.
    const parts = Math.max(
      1,
      Math.ceil(((speed + Math.abs(r.omega) * r.radius) * STEP) / (b.radius * 0.48)),
    )
    const dt = STEP / parts
    this.pressure *= Math.exp(-STEP * (this.time - this.lastHit < 0.09 ? 0.45 : 2.3))
    for (let j = 0; j < parts; j++) {
      const dist = this.radial
      const nx = dist ? b.x / dist : 1,
        ny = dist ? b.y / dist : 0
      let vr = b.vx * nx + b.vy * ny
      let vt = b.vy * nx - b.vx * ny
      if (this.cleared) {
        // Turn inward motion along the cleared frontier with continuous steering.
        // No spent ring participates in collision detection.
        const previous = this.rings[this.cleared - 1]
        const free = dist - previous.radius - clearance
        const room = r.radius - previous.radius - 2 * clearance
        const bend = clamp(1 - free / (room * 0.78))
        if (vr < 0 && bend > 0) {
          const capped = Math.max(vr, (-Math.max(0, free) * speed) / (room * 0.44))
          vr = capped
          vt = this.direction * Math.sqrt(Math.max(0, speed * speed - vr * vr))
        }
        if (free < room * 0.34) vr += ((dt * speed * speed) / room) * 1.6
        vt += dt * speed * scale * this.direction * 0.85
      } else {
        // The entire central disk is playable. Gravity curves the first flight.
        vr += dt * ny * 92 * scale * scale
        vt += dt * nx * 92 * scale * scale
      }
      if (!this.cleared && remaining < 0.85) {
        const tx = Math.cos(r.angle) * r.radius - b.x,
          ty = Math.sin(r.angle) * r.radius - b.y
        const accel =
          (dt * scale * speed * clamp((0.85 - remaining) * 11, 0, 9)) / Math.max(1, Math.hypot(tx, ty))
        vr += (nx * tx + ny * ty) * accel
        vt += (nx * ty - ny * tx) * accel
      }
      const alignment = Math.abs(angleDiff(Math.atan2(b.y, b.x) - r.angle))
      if (remaining < crossing * scale + 0.5 && alignment < gap * 0.49) {
        vr += speed * dt * scale * 7
        vt *= Math.exp(-dt * scale * 4)
      }
      b.vx = vr * nx - vt * ny
      b.vy = vr * ny + vt * nx
      b.setSpeed(speed)
      b.x += b.vx * dt
      b.y += b.vy * dt
      r.angle += r.omega * dt
      if (collide(b, r, gap, r.omega)) {
        this.direction = Math.sign(b.vy * b.x - b.vx * b.y) || this.direction
        if (this.time - this.lastWall > 0.054 / scale) {
          this.hits++
          this.lastWall = this.lastHit = this.time
          this.pressure = clamp(this.pressure + 0.15 + 0.34 * clamp(Math.abs(vr) / speed))
          r.flash = 1
          this.emit('hit', b.x, b.y)
        }
      }
      if (dist < r.radius && this.radial >= r.radius) {
        this.through = Math.abs(angleDiff(Math.atan2(b.y, b.x) - r.angle)) < gap / 2
      }
      if (this.radial < r.radius) this.through = false
      if (this.through && this.radial >= r.radius + clearance) {
        this.through = false
        r.escapedAt = this.time
        this.cleared++
        this.pace = this.pace * 0.45 + (this.time - this.lastEscape) * 0.55
        this.lastEscape = this.time
        this.pressure *= 0.14
        this.direction = Math.sign(b.vy * b.x - b.vx * b.y) || this.direction
        this.schedule()
        this.emit(this.finished ? 'final' : 'escape', b.x, b.y)
        break
      }
    }
  }
}
