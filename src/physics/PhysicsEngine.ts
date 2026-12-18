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
  private readonly bands: Ring[]
  private readonly scale: number
  private readonly gravity: number
  private gate = 0
  private targetSpeed = 0
  private crossed = 0

  constructor(
    s: Settings,
    public duration: number,
    private emit: (k: Impact, x: number, y: number) => void = () => {},
    seed = Math.random(),
  ) {
    const b = this.ball
    b.radius = s.radius
    const phase = seed * TAU
    const orientation = phase + 1.52 + Math.sin(phase * 3) * 0.6
    if (s.rings >= 10) this.packed = new PackedField(s, orientation, OUTER)
    this.rings =
      this.packed?.rings ??
      Array.from(
        { length: s.rings },
        (_, i) => new Ring(OUTER - (s.rings - 1 - i) * s.spacing, s.thickness, i, orientation),
      )
    this.bands = this.packed?.bands ?? this.rings
    this.scale = Math.max(1, Math.min(24, 24 / duration))
    this.gravity = 145 * this.scale * this.scale
    this.targetSpeed = (this.rings[0].radius * 1.8 + 150) * s.speed * this.scale
    b.vx = this.targetSpeed * Math.cos(phase)
    b.vy = this.targetSpeed * Math.sin(phase)
    this.gain = s.startVolume
  }
  get finished() {
    return this.cleared === this.rings.length
  }
  get radial() {
    return Math.hypot(this.ball.x, this.ball.y)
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
    const until = Math.min(elapsed, this.duration)
    while (!this.finished && this.time + STEP <= until + 1e-8) {
      this.time += STEP
      this.step(s, energy)
    }
    this.gain = motionGain(this.radial, this.pressure, this.cleared, this.rings.length, s)
  }

  // Estimate the next outgoing intersection of the flight with the live rim.
  // This prediction drives the gaps only. It never writes to the ball.
  private rotate(s: Settings, energy: number, gap: number) {
    const b = this.ball,
      scale = this.scale
    const active = this.rings[this.cleared]
    const v = Math.max(0.01, Math.hypot(b.vx, b.vy))
    const dot = b.x * b.vx + b.y * b.vy
    const r2 = b.x * b.x + b.y * b.y
    const reach = active.radius - b.radius - active.thickness / 2
    const eta = Math.max(
      0,
      (-dot + Math.sqrt(Math.max(0, dot * dot + v * v * (reach * reach - r2)))) / (v * v),
    )
    const x = b.x + eta * b.vx,
      y = b.y + eta * b.vy + this.gravity * eta * eta * 0.5
    const impact = Math.atan2(y, x)
    const budget = this.duration * 0.878
    const left = this.bands.length - this.gate
    const due = this.time + (budget - this.time) / left
    const planned = (budget * (this.gate + 1)) / this.bands.length
    const arrival = this.time + eta
    const spin = s.rotation * (s.reduced ? 0.6 : 1) * (1 + 0.2 * energy)
    const wait = left === 1 ? budget : Math.min(due, planned)
    const leadTime = (wait - arrival) * scale
    const crossing = (this.bands[this.gate + 1]?.radius ?? OUTER) - reach
    const open = leadTime < 0.31 + (crossing * scale) / v
    const touching = r2 >= (reach - 3) ** 2
    const response = scale * Math.max(1, s.speed)
    const follow = Math.min(1, eta * response * 8)
    for (let i = active.band; i < this.bands.length; i++) {
      const band = this.bands[i]
      const natural = band.spin * spin * scale
      let target = natural
      if (i <= this.gate + 1) {
        // Leave the next wall solid so the reflected ball can fly back across
        // the entire open disk. Never swing a gap shut around a crossing ball.
        const clear = i < this.gate || (i === this.gate && open)
        const offset = clear ? 0 : Math.sign(band.spin) * (gap / 2 + 1.05)
        const error = angleDiff(impact + offset - band.angle)
        const steer = clamp(error * 8 * response, -6.4 * response, 6.4 * response)
        const weight = clear || i === this.gate + 1 || left === 1 ? 1 : clamp((2.2 - leadTime) * 1.6)
        target = (natural + (steer - natural) * weight) * follow
        if (touching) target = 0
      }
      band.omega += (target - band.omega) * (1 - Math.exp(-STEP * response * 13))
    }
    const base = (active.radius * 1.8 + 150) * s.speed * (1 + 0.08 * energy)
    this.targetSpeed = base * scale
  }
  private step(s: Settings, energy: number) {
    const b = this.ball,
      scale = this.scale
    const gap = (s.gap * Math.PI) / 180
    this.pressure *= Math.exp(-STEP * (this.time - this.lastHit < 0.09 ? 0.65 : 2.7))
    this.rotate(s, energy, gap)
    let fastest = 0
    for (const band of this.bands) {
      band.flash *= 0.95
      fastest = Math.max(fastest, Math.abs(band.omega) * OUTER)
    }
    const speed = Math.hypot(b.vx, b.vy)
    const parts = Math.max(
      1,
      Math.ceil(((Math.max(speed, this.targetSpeed) + fastest) * STEP) / (b.radius * 0.45)),
    )
    const h = STEP / parts
    for (let k = 0; k < parts; k++) {
      for (const band of this.bands) band.angle += band.omega * h
      // Unconstrained Cartesian flight. Gravity and speed regulation bend
      // the trajectory gently. Only a solid arc or a tap redirects it.
      b.vy += this.gravity * h
      const v = Math.hypot(b.vx, b.vy)
      b.setSpeed(v + (this.targetSpeed - v) * (1 - Math.exp(-h * scale * 7)))
      b.x += b.vx * h
      b.y += b.vy * h
      this.contact(gap)
      if (this.finished) return
    }
  }
  private contact(gap: number) {
    const b = this.ball
    const active = this.rings[this.cleared]
    const skin = b.radius + active.thickness / 2
    const d = this.radial
    if (d < active.radius - skin) return
    // A finite ball overlaps several touching layers. Only scan those
    // within its radial footprint, and stop at the first solid impact.
    for (let i = active.band; i < this.bands.length; i++) {
      const band = this.bands[i]
      if (band.radius > d + skin) break
      const r = this.packed ? this.packed.closest(i, this.cleared, b, gap) : band
      const vx = b.vx,
        vy = b.vy
      if (collide(b, r, gap, r.omega)) {
        // Transfer a little tangential momentum on contact, without replacing
        // the inward component of a reflected velocity.
        const dist = this.radial
        const tangent = (b.vy * b.x - b.vx * b.y) / dist
        const limit = Math.hypot(vx, vy) * 0.115
        const rim = (r.omega + this.bands[r.band].spin * this.scale) * r.radius
        const slip = clamp((rim - tangent) * 0.27, -limit, limit)
        b.vx -= (slip * b.y) / dist
        b.vy += (slip * b.x) / dist
        b.setSpeed(Math.min(this.targetSpeed * 1.16, Math.hypot(b.vx, b.vy)))
        this.gate = Math.max(this.gate, r.band)
        if (this.time - this.lastHit > 0.045 / this.scale) {
          const strength = clamp(Math.hypot(b.vx - vx, b.vy - vy) / (2 * this.targetSpeed))
          this.hits++
          this.lastHit = this.time
          this.pressure = clamp(this.pressure + 0.14 + 0.28 * strength)
          r.flash = 1
          this.emit('hit', b.x, b.y)
        }
        break
      }
    }
    const radius = this.radial,
      angle = Math.atan2(b.y, b.x)
    // Remember the actual centerline crossing. At trailing-edge clearance
    // the tip can already have moved past the ball's original angle.
    while (this.crossed > this.cleared && radius < this.rings[this.crossed - 1].radius) this.crossed--
    while (this.crossed < this.rings.length) {
      const r = this.rings[this.crossed]
      if (radius < r.radius) break
      this.packed?.orient(r)
      if (Math.abs(angleDiff(angle - r.angle)) >= gap / 2) break
      this.crossed++
    }
    while (this.cleared < this.crossed) {
      const r = this.rings[this.cleared]
      if (radius < r.radius + skin) break
      this.packed?.orient(r)
      r.escapedAt = this.time
      this.cleared++
      this.pace = this.pace * 0.8 + (this.time - this.lastEscape) * 0.2
      this.lastEscape = this.time
      this.pressure *= this.packed ? 0.986 : 0.14
      if (!this.finished) this.gate = Math.max(this.gate, this.rings[this.cleared].band)
      this.emit(this.finished ? 'final' : 'escape', b.x, b.y)
    }
  }
}
