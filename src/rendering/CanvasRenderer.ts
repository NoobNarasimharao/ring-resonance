import { drawPacked } from './PackedRenderer'
import type { Settings, Energy } from '../types'
import { clamp } from '../types'
import type { Cover } from '../audio/Artwork'
import { PhysicsEngine } from '../physics/PhysicsEngine'
import { ParticleSystem } from './ParticleSystem'
import { BackgroundRenderer } from './BackgroundRenderer'
import { TAU, circle, comet, light, random } from './GlowEffects'

export class CanvasRenderer {
  private c: CanvasRenderingContext2D
  private bg = new BackgroundRenderer()
  private particles = new ParticleSystem()
  private world: PhysicsEngine
  private history = new Float32Array(144)
  private count = 0
  private last = 0
  private w = 0
  private h = 0
  private quality = 1
  private slow = 0
  private scratches: Path2D[] = []
  private brushKey = ''
  constructor(
    private canvas: HTMLCanvasElement,
    private s: Settings,
    duration: number,
    private title: string,
  ) {
    const c = canvas.getContext('2d', { alpha: false })
    if (!c) throw Error('Canvas unavailable')
    this.c = c
    this.world = new PhysicsEngine(s, duration, (kind, x, y) => {
      const { particles, reduced, neon } = this.s
      const mult = particles * (reduced ? 0.22 : 1)
      this.particles.burst(
        x,
        y,
        (kind === 'hit' ? 10 : this.world.packed ? 2 : 54) * mult,
        neon,
        kind === 'hit' ? 0.65 : 1,
      )
      if (kind === 'final') {
        this.particles.burst(0, 0, 540 * mult, neon, 2)
        this.particles.burst(0, 0, 340 * mult, '#ffffff', 1.45, true)
      }
    })
  }
  get remaining() {
    return this.world.rings.length - this.world.cleared
  }
  get gain() {
    return this.world.gain
  }
  aim(x: number, y: number) {
    this.world.impulse(
      (x / this.canvas.clientWidth - 0.5) * this.w,
      (y / this.canvas.clientHeight - 0.5) * this.h,
    )
  }
  private resize(dt: number) {
    const { canvas, s } = this
    this.slow = Math.max(0, this.slow + (dt > 0.025 && dt < 0.2 ? 1 : -1))
    if (this.slow > 24) {
      this.quality = Math.max(0.55, this.quality * 0.82)
      this.slow = 0
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const cap = ({ Low: 0.8, Medium: 1, High: 1.65, Ultra: 2.5 } as Record<string, number>)[s.quality]
    const ratio = Math.min(devicePixelRatio, cap, Math.sqrt(6000000 / (w * h))) * this.quality
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio) || !this.w) {
      canvas.width = w * ratio
      canvas.height = h * ratio
      const unit = Math.min(w / 1010, h / 1150)
      this.w = w / unit
      this.h = h / unit
      this.c.setTransform(unit * ratio, 0, 0, unit * ratio, canvas.width / 2, canvas.height / 2)
    }
  }
  private rings(e: Energy, elapsed: number) {
    const { c, world, s } = this
    if (world.packed) {
      drawPacked(c, world, s, e, elapsed)
      return
    }
    const gap = (s.gap * Math.PI) / 180
    if (s.textured && this.brushKey !== String(gap)) {
      this.brushKey = String(gap)
      const rand = random(665)
      this.scratches = world.rings.map((r) => {
        const path = new Path2D()
        for (let j = 0; j < 140; j++) {
          const angle = gap / 2 + rand() * (TAU - gap)
          const radius = r.radius + (rand() - 0.5) * (r.thickness + 9)
          path.moveTo(radius * Math.cos(angle), radius * Math.sin(angle))
          path.arc(0, 0, radius, angle, Math.min(TAU - gap / 2, angle + 0.12 * rand()))
        }
        return path
      })
    }
    const motion = s.reduced ? 0.2 : 1
    for (const [i, r] of world.rings.entries()) {
      const age = r.escapedAt < 0 ? 0 : elapsed - r.escapedAt
      if (age > 0.64) continue
      const active = i === world.cleared
      c.save()
      c.rotate(r.angle)
      const fade = 1 - clamp(age / 0.64)
      const radius = r.radius + age * 34 * motion
      if (age > 0) c.setLineDash([18 * fade + 0.1, 1 + age * 32])
      circle(c, 0, 0, radius, gap / 2, TAU - gap / 2)
      c.globalAlpha = fade
      c.strokeStyle = '#070114'
      c.lineWidth = r.thickness + 3
      c.stroke()
      const energy = motion * (0.42 * e.level + 0.38 * e.bass + 0.2 * e.peak)
      c.strokeStyle = s.neon
      if (s.quality !== 'Low') {
        c.globalAlpha = fade * (0.06 + 0.1 * energy + 0.22 * r.flash + (active ? 0.13 : 0))
        c.lineWidth = r.thickness + 10 + energy * 9
        c.stroke()
        c.lineWidth = r.thickness + 4
        c.stroke()
      }
      c.globalAlpha = fade * (active || age > 0 ? 1 : 0.5 + 0.26 * energy)
      c.strokeStyle = active ? '#fffaff' : s.neon
      c.lineWidth = r.thickness
      c.stroke()
      c.globalAlpha = fade * (active ? 0.95 : 0.6)
      c.strokeStyle = '#ffffff'
      c.lineWidth = 1.1 + e.high * motion
      c.stroke()
      if (s.textured && !age) {
        c.strokeStyle = s.neon
        c.globalAlpha *= 0.8
        c.lineWidth = 1.2
        c.stroke(this.scratches[i])
      }
      for (const a of [-gap / 2, gap / 2]) {
        const x = radius * Math.cos(a),
          y = radius * Math.sin(a)
        c.globalAlpha = fade
        if (active) light(c, x, y, 24, s.neon, 0.88)
        c.fillStyle = active ? 'white' : s.neon
        circle(c, x, y, r.thickness / 2 + 1.3)
        c.fill()
      }
      c.restore()
    }
  }
  private label(art: Cover | undefined, final: number) {
    const { c, s, world } = this
    c.save()
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    const small = Math.min(1, world.rings[0].radius / 152)
    if (final >= 0) {
      c.globalAlpha = clamp(final * 2.7)
      if (art) {
        const size = 300 + 30 * clamp(final)
        c.save()
        c.beginPath()
        c.roundRect(-size / 2, -size / 2 - 36, size, size, 26)
        c.clip()
        c.drawImage(art.image, -size / 2, -size / 2 - 36, size, size)
        c.restore()
      }
      c.fillStyle = 'white'
      c.font = '800 46px "Manrope Variable",sans-serif'
      c.fillText(this.title, 0, art ? 195 : 0, 740)
    } else if (s.overlay !== 'None') {
      c.scale(small, small)
      c.globalAlpha = clamp((world.radial - 45) / 85, s.overlay === 'Artwork' ? 0.16 : 0.34, 0.94)
      if (s.overlay === 'Artwork' && art) {
        circle(c, 0, 0, 57)
        if (s.border) {
          c.strokeStyle = '#ffffffcb'
          c.lineWidth = 5
          c.stroke()
        }
        c.clip()
        c.drawImage(art.image, -57, -57, 114, 114)
      } else {
        const count = s.overlay === 'Remaining rings',
          percent = s.overlay === 'Progress'
        const text = count
          ? String(this.remaining)
          : percent
            ? Math.floor((world.cleared / world.rings.length) * 100) + '%'
            : this.title
        c.fillStyle = '#ffffff'
        c.font = '800 ' + (count ? 86 : percent ? 61 : 32) + 'px "Manrope Variable",sans-serif'
        c.fillText(text, 0, count ? -13 : 0, 222)
        if (count) {
          c.font = '700 14px "Manrope Variable",sans-serif'
          c.fillStyle = '#e8deff'
          c.fillText(this.remaining === 1 ? 'R I N G   L E F T' : 'R I N G S   L E F T', 0, 48)
        }
      }
    }
    c.restore()
  }
  draw(elapsed: number, duration: number, e: Energy, s: Settings, frame: number, cover?: Cover) {
    this.s = s
    this.resize(frame)
    const { c, world, w, h } = this
    const dt = elapsed - this.last
    this.last = elapsed
    world.advance(elapsed, s, e.mid)
    const final = world.finished ? elapsed - world.lastEscape : -1
    const shock = final < 0 ? 0 : clamp(1 - final / 1.8)
    this.bg.draw(c, w, h, s, cover, elapsed, e.level, shock)
    const motion = s.reduced ? 0 : 1
    c.save()
    const shake = motion * (e.peak * 1.7 + shock * 3)
    c.translate(shake * Math.sin(elapsed * 74), shake * Math.cos(elapsed * 103))
    c.lineCap = 'round'
    this.rings(e, elapsed)
    if (shock) {
      light(c, 0, 0, 610, s.neon, shock * 0.4)
      for (let i = 0; i < 3; i++) {
        const a = final - i * 0.14
        if (a < 0) continue
        c.globalAlpha = clamp(1 - a)
        c.strokeStyle = i === 0 ? 'white' : s.neon
        c.lineWidth = 6 - i
        circle(c, 0, 0, 170 + a * (370 + motion * 340))
        c.stroke()
      }
      c.globalAlpha = 1
    }
    this.label(cover, final)
    const b = world.ball
    const travel = clamp(final) * 0.74
    const x = b.x + b.vx * travel,
      y = b.y + b.vy * travel
    if (dt > 0 || this.count === 0) {
      this.history.copyWithin(2, 0)
      this.history[0] = x
      this.history[1] = y
      this.count = Math.min(72, this.count + 1)
      if (!world.finished && Math.random() < dt * (18 + e.high * 48) * motion)
        this.particles.burst(x, y, (1 + e.peak * 7) * s.particles, s.neon, 0.4)
    }
    this.particles.draw(c, dt)
    c.globalAlpha = 1 - clamp(final)
    const n = Math.min(this.count, s.trail)
    for (let i = n - 1; i > 0; i--) {
      const a = (1 - i / n) ** 2
      c.lineWidth = (1 + e.mid * 0.5) * a * b.radius * 1.65
      c.strokeStyle = 'rgba(252,245,255,' + a * (0.57 + e.high * 0.43) + ')'
      c.beginPath()
      c.moveTo(this.history[i * 2], this.history[i * 2 + 1])
      c.lineTo(this.history[i * 2 - 2], this.history[i * 2 - 1])
      c.stroke()
    }
    circle(c, x, y, b.radius + 2)
    c.fillStyle = '#250d44'
    c.fill()
    comet(c, x, y, b.radius, s.glow * (1 + e.peak))
    c.restore()
    return elapsed >= duration
  }
}
