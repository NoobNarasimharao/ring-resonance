import { Ball } from './Ball'
import { Ring } from './Ring'
import { collide, wall } from './CollisionDetector'
import { clamp, type Energy, type Settings } from '../types'

export type EventKind = 'core' | 'hit' | 'pass'
export const STEP = 1 / 120
export class PhysicsEngine {
  ball = new Ball()
  rings: Ring[] = []
  core = 137
  flash = 0
  passes = 0
  hits = 0
  private remainder = 0
  constructor(public emit: (kind: EventKind, x: number, y: number) => void) {}

  impulse(x: number, y: number) {
    const b = this.ball
    const a = Math.atan2(y - b.y, x - b.x)
    b.vx = 420 * Math.cos(a)
    b.vy = 420 * Math.sin(a)
  }
  advance(dt: number, s: Settings, e: Energy, t: number) {
    if (this.rings.length !== s.rings) {
      const d = Math.hypot(this.ball.x, this.ball.y)
      this.rings = Array.from({ length: s.rings }, (_, i) => {
        const r = new Ring(i, s.rings)
        r.side = d > r.radius ? 1 : -1
        return r
      })
    }
    this.remainder += Math.min(0.1, dt)
    while (this.remainder >= STEP) {
      this.step(s, e, t)
      this.remainder -= STEP
    }
  }
  private step(s: Settings, e: Energy, t: number) {
    const b = this.ball
    const speed = s.speed * (310 + 190 * t * t + 70 * e.level) * (s.reduced ? 0.65 : 1)
    const spin = s.rotation * (1 + 0.55 * e.mid + 0.55 * t) * (s.reduced ? 0.35 : 1)
    const gap = (s.gap * Math.PI) / 180
    // Bound relative movement of ball and fastest possible tip to half a radius.
    const steps = Math.ceil(((speed + spin * 420) * STEP) / (b.radius * 0.5))
    const dt = STEP / steps
    this.core = 137 + (e.bass * 4 + e.peak * 2) * (s.reduced ? 0.3 : 1)
    this.flash *= 0.956
    for (const r of this.rings) {
      r.thickness = 6 + e.bass * 2 + e.mid * 1.5
      r.flash *= 0.95
    }
    for (let i = 0; i < steps; i++) {
      b.vy += dt * 145
      b.setSpeed(speed)
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (wall(b, this.core) || wall(b, 457, true)) {
        this.flash = 1
        this.hits++
        this.emit('core', b.x, b.y)
      }
      for (const r of this.rings) {
        const omega = r.spin * spin
        r.angle += omega * dt
        if (collide(b, r, gap, omega)) {
          this.hits++
          r.flash = 0.6
          this.flash = Math.max(this.flash, 0.58)
          this.emit('hit', b.x, b.y)
        }
        // Credit only a complete transit across the expanded collision band.
        const diff = Math.hypot(b.x, b.y) - r.radius
        if (Math.abs(diff) > b.radius + r.thickness / 2 && Math.sign(diff) !== r.side) {
          r.side = Math.sign(diff)
          r.flash = 1
          this.flash = 1
          this.passes++
          this.emit('pass', b.x, b.y)
        }
      }
    }
  }
}

// Event credit cannot exhaust the clock. It tapers as the finish approaches.
export function progress(
  elapsed: number,
  length: number,
  passes: number,
  hits: number,
  initial: number,
) {
  const t = clamp(elapsed / length)
  const u = clamp(t / 0.966)
  const credit = 0.34 * (1 - Math.exp(-passes * 0.047 - hits * 0.002))
  const fraction = u ** 1.15 + (1 - u) * credit
  return { t, counter: Math.ceil(initial * (1 - clamp(fraction))), clarity: clamp(fraction / 0.89) }
}
