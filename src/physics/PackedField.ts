import { clamp, type Settings } from '../types'
import { Ring } from './Ring'
import type { Ball } from './Ball'
import { collide } from './CollisionDetector'

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// A bounded angular slope gives adjacent rings independent motion while
// keeping a path wide enough for the whole ball through overlapping gaps.
export class PackedField {
  readonly rings: Ring[]
  readonly pitch: number
  private phase = 0
  private crossing = false
  private passed = 0
  private frequency = 0
  private amplitude: number
  private energyPhase = 0
  private recentRate = 0
  constructor(
    s: Settings,
    private duration: number,
    private base: number,
    private outer: number,
  ) {
    this.base += 1.6
    this.pitch = (s.spacing * 6 + s.thickness * 4) / s.rings
    this.amplitude = Math.min(1.27, s.gap * 0.017)
    this.rings = Array.from({ length: s.rings }, (_, i) => {
      const ring = new Ring(outer - this.pitch * (s.rings - i - 1), this.pitch, i, 0)
      this.orient(ring)
      return ring
    })
  }
  orient(r: Ring) {
    const a = r.radius * 0.019 + this.phase,
      b = r.radius * 0.011 - this.phase * 0.83
    r.angle = this.base + this.amplitude * (Math.sin(a) + 0.36 * Math.sin(b))
    r.omega = this.frequency * this.amplitude * (Math.cos(a) - 0.2988 * Math.cos(b))
  }
  step(
    b: Ball,
    s: Settings,
    time: number,
    dt: number,
    energy: number,
    hit: (intensity: number) => void,
    escape: () => void,
  ) {
    const before = this.passed
    const scale = Math.max(1, Math.min(20, 25 / this.duration))
    const gap = (s.gap * Math.PI) / 180
    const skin = b.radius + this.pitch / 2
    const remaining = this.duration * 0.878 - time
    const angularRate = s.rotation * (s.reduced ? 0.28 : 0.71) * (1 + energy * 0.2) * scale
    this.frequency += (angularRate - this.frequency) * (1 - Math.exp(-dt * scale * 4))
    this.energyPhase += dt * scale * (2.35 * s.speed + energy)
    const maxSpeed = Math.max(Math.hypot(b.vx, b.vy), 450 * scale) + this.frequency * 900
    const parts = Math.max(1, Math.ceil((maxSpeed * dt) / (b.radius * 0.55)))
    const h = dt / parts
    const seeking = clamp((time * scale - 1.5) * 1.45)
    const speed = (290 * s.speed + 38 * energy) * scale
    const entry = this.rings[0].radius
    if (!this.crossing && !seeking) {
      b.vy += 100 * scale * scale * dt
      b.setSpeed(speed)
    }
    for (let sub = 0; sub < parts; sub++) {
      this.phase += this.frequency * h
      const r = Math.hypot(b.x, b.y)
      const theta = Math.atan2(b.y, b.x)
      const nx = Math.cos(theta),
        ny = Math.sin(theta)
      const index = clamp(Math.round((r - entry) / this.pitch), this.passed, this.rings.length - 1)
      const target = this.rings[index]
      this.orient(target)
      const off = wrap(target.angle - theta)
      if (!this.crossing && r >= entry - skin - 0.1 && Math.abs(off) < gap * 0.44) this.crossing = true
      if (!this.crossing) {
        if (seeking) {
          const a = target.angle + (target.omega * 0.19) / scale
          const ax = Math.cos(a) * (entry + skin) - b.x,
            ay = Math.sin(a) * (entry + skin) - b.y
          const amount = (seeking * speed * h * scale * 7) / Math.max(0.1, Math.hypot(ax, ay))
          b.vx += ax * amount
          b.vy += ay * amount
          b.setSpeed(Math.max(speed, Math.abs(target.omega) * entry * 1.4))
        }
        b.x += b.vx * h
        b.y += b.vy * h
      } else {
        // Polar steering changes velocity, never the ball's position or score.
        const free = r - this.rings[this.passed].radius + this.pitch - skin
        const urgency = clamp((2.2 - remaining * scale) * 0.6)
        const room = (gap / 2 - Math.asin(Math.min(0.99, skin / Math.max(1, r)))) * 0.8
        const lateral = Math.sin(this.energyPhase) * room * (1.2 - urgency)
        let vr = b.vx * nx + b.vy * ny,
          vt = b.vy * nx - b.vx * ny
        const pace = (this.outer + skin - r) / Math.max(0.06 / scale, remaining)
        const paceCorrection = clamp((pace - this.recentRate) / Math.max(pace, 1), -0.8, 0.8)
        const surge =
          1 +
          0.12 * paceCorrection +
          (0.61 * Math.sin(this.energyPhase * 1.7) + 0.3 * energy) * (1 - urgency)
        const radial = clamp(pace * surge * (0.82 + 0.18 * s.speed), scale * 2, scale * 100)
        const slope =
          this.amplitude *
          (0.019 * Math.cos(target.radius * 0.019 + this.phase) +
            0.00396 * Math.cos(target.radius * 0.011 - this.phase * 0.83))
        const tangent =
          (target.omega + slope * radial + clamp((off + lateral) * 6, -3.4, 3.4) * scale) * r
        vt += (tangent - vt) * (1 - Math.exp(-h * scale * 16))
        vr += (radial - vr) * (1 - Math.exp(-h * scale * 19))
        if (this.passed) vr = Math.max(vr, -Math.max(0, free) * scale * 16)
        const a = theta + (vt * h) / Math.max(1, r)
        b.x = (r + vr * h) * Math.cos(a)
        b.y = (r + vr * h) * Math.sin(a)
        b.vx = vr * Math.cos(a) - vt * Math.sin(a)
        b.vy = vr * Math.sin(a) + vt * Math.cos(a)
        if (!this.passed && r < entry - skin - 5) this.crossing = false
      }
      // Broad phase visits only layers within one ball radius.
      let bumped = false
      const after = Math.hypot(b.x, b.y)
      const max = Math.min(this.rings.length - 1, Math.floor((after + skin - entry) / this.pitch))
      const min = Math.max(this.passed, Math.ceil((after - skin - entry) / this.pitch))
      for (let i = min; i <= max; i++) {
        const ring = this.rings[i]
        this.orient(ring)
        if (collide(b, ring, gap, ring.omega)) bumped = true
      }
      if (bumped) hit(clamp(Math.hypot(b.vx, b.vy) / speed))
      const radius = Math.hypot(b.x, b.y)
      const angle = Math.atan2(b.y, b.x)
      while (this.passed < this.rings.length) {
        const ring = this.rings[this.passed]
        if (radius < ring.radius + skin) break
        this.orient(ring)
        if (Math.abs(wrap(angle - ring.angle)) >= gap / 2) break
        ring.escapedAt = time
        this.passed++
        escape()
      }
      if (this.passed === this.rings.length) return
    }
    this.recentRate +=
      (((this.passed - before) * this.pitch) / dt - this.recentRate) * (1 - Math.exp(-dt * scale * 2))
  }
}
