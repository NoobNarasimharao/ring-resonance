import { PhysicsEngine, progress } from '../physics/PhysicsEngine'
import type { Energy, Settings } from '../types'
import { ParticleSystem } from './ParticleSystem'
import { BackgroundRenderer } from './BackgroundRenderer'
import { TAU, light, random, circle, comet } from './GlowEffects'

function brush(radius: number, gap: number) {
  const rand = random((radius * 100) | 0)
  const path = new Path2D()
  for (let i = 0; i < radius * 1.9; i++) {
    const start = gap / 2 + (TAU - gap) * rand()
    const end = Math.min(TAU - gap / 2, start + 0.002 + 0.17 * rand() ** 4)
    const d = radius + (rand() - 0.5) * 17 + Math.sin(start * 21) * 2.5
    path.moveTo(Math.cos(start) * d, Math.sin(start) * d)
    path.arc(0, 0, d, start, end)
  }
  const image = document.createElement('canvas')
  const half = Math.ceil(radius + 15)
  image.width = image.height = 2 * half
  const ctx = image.getContext('2d')!
  ctx.translate(half, half)
  ctx.strokeStyle = '#06020b'
  ctx.lineWidth = 2.25
  ctx.lineCap = 'round'
  ctx.stroke(path)
  return image
}

export class CanvasRenderer {
  private c: CanvasRenderingContext2D
  private background = new BackgroundRenderer()
  private sparks = new ParticleSystem()
  private brushes: HTMLCanvasElement[] = []
  private pathKey = ''
  private world: PhysicsEngine
  private w = 0
  private h = 0
  private trail = new Float32Array(80)
  private count = 0
  private slow = 0
  private scale = 1
  private ratio = 0
  private last = 0
  private age = -1
  clarity = 0
  counter = 0
  constructor(
    private canvas: HTMLCanvasElement,
    private settings: Settings,
  ) {
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw Error('Canvas unavailable')
    this.c = context
    this.world = new PhysicsEngine((kind, x, y) => {
      const s = this.settings
      this.sparks.burst(x, y, (kind === 'pass' ? 42 : 9) * s.particles * (s.reduced ? 0.25 : 1), s.neon)
    })
  }
  aim(x: number, y: number) {
    this.world.impulse(
      (x / this.canvas.clientWidth - 0.5) * this.w,
      (y / this.canvas.clientHeight - 0.5) * this.h,
    )
  }
  private resize(dt: number, s: Settings) {
    if (dt > 0.024 && dt < 0.2) this.slow++
    else this.slow = Math.max(0, this.slow - 1)
    if (this.slow > 24) {
      this.scale = Math.max(0.5, this.scale * 0.8)
      this.slow = 0
    }
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    const cap = ({ Low: 0.8, Medium: 1, High: 1.65, Ultra: 2.5 } as Record<string, number>)[s.quality]
    const ratio = Math.min(devicePixelRatio, cap, Math.sqrt(6000000 / (w * h))) * this.scale
    if (
      this.ratio !== ratio ||
      this.canvas.width !== Math.floor(w * ratio) ||
      this.canvas.height !== Math.floor(h * ratio)
    ) {
      this.canvas.width = w * ratio
      this.canvas.height = h * ratio
      const unit = Math.min(w, h) / 1024
      this.w = w / unit
      this.h = h / unit
      this.c.setTransform(
        unit * ratio,
        0,
        0,
        unit * ratio,
        this.canvas.width / 2,
        this.canvas.height / 2,
      )
      this.ratio = ratio
    }
  }
  draw(elapsed: number, duration: number, e: Energy, s: Settings, frame: number) {
    this.settings = s
    this.resize(frame, s)
    const { c, world, w, h } = this
    const dt = Math.max(0, elapsed - this.last)
    this.last = elapsed
    if (this.age < 0) world.advance(dt, s, e, elapsed / duration)
    const { counter, clarity } = progress(elapsed, duration, world.passes, world.hits, s.counter)
    this.clarity = clarity
    this.counter = counter
    const intensity = s.particles * (s.reduced ? 0.22 : 1)
    const b = world.ball
    if (!counter && this.age < 0) {
      this.age = 0
      this.sparks.burst(0, 0, 410 * intensity, s.neon, 2)
      this.sparks.burst(0, 0, 510 * intensity, '#c796ff', 1.4, true)
      this.sparks.burst(b.x, b.y, 85 * intensity, '#ffffff', 1.6)
    }
    const f = Math.max(0, this.age)
    const motion = s.reduced ? 0.24 : 1
    this.background.draw(c, w, h, s.background)
    c.globalCompositeOperation = 'lighter'
    light(c, 0, 0, 680, '#a553ff', 0.16 + e.level * 0.44 * motion)
    c.globalCompositeOperation = 'source-over'
    if (f > 0) {
      c.fillStyle = 'rgba(0,0,0,' + Math.min(1, f * 0.78) + ')'
      c.fillRect(-w / 2, -h / 2, w, h)
    }
    const gap = (s.gap * Math.PI) / 180
    const key = s.quality === 'Low' ? 'low' : s.rings + '-' + s.gap
    if (this.pathKey !== key) {
      this.brushes = key === 'low' ? [] : world.rings.map((r) => brush(r.radius, gap))
      this.pathKey = key
    }
    c.lineCap = 'round'
    for (const [i, r] of world.rings.entries()) {
      c.save()
      c.rotate(r.angle)
      c.globalAlpha = Math.max(0, 1 - f * 1.6)
      const stretch = 1 + f * f * motion
      c.scale(stretch, stretch)
      circle(c, 0, 0, r.radius, gap / 2, TAU - gap / 2)
      c.strokeStyle = '#06030c'
      c.lineWidth = r.thickness
      c.stroke()
      if (s.quality !== 'Low') {
        c.save()
        c.scale(1 + e.high * 0.008 * motion, 1 + e.mid * 0.006 * motion)
        c.globalAlpha *= 0.69 + 0.3 * e.high
        const image = this.brushes[i]
        c.drawImage(image, -image.width / 2, -image.height / 2)
        c.restore()
      }
      if (r.flash > 0.02) {
        c.globalAlpha *= r.flash
        c.strokeStyle = s.neon
        c.lineWidth = 2.2
        c.stroke()
      }
      for (const a of [gap / 2, -gap / 2]) {
        const x = Math.cos(a) * r.radius,
          y = Math.sin(a) * r.radius
        c.fillStyle = '#edd9ff'
        circle(c, x, y, 2.3)
        c.fill()
      }
      c.restore()
    }
    const pulse = Math.max(world.flash, f > 0 ? 1 : 0)
    c.save()
    c.globalAlpha = Math.max(0, 1 - f * 0.81)
    light(c, 0, 0, world.core * 1.95, s.neon, Math.min(1, pulse * s.glow))
    const disk = c.createRadialGradient(-40, -45, 0, 0, 0, world.core)
    disk.addColorStop(0, '#150825')
    disk.addColorStop(1, '#020104')
    c.fillStyle = disk
    circle(c, 0, 0, world.core)
    c.fill()
    c.strokeStyle = s.neon
    c.lineWidth = 1 + 3 * pulse
    c.save()
    c.globalAlpha *= pulse
    c.shadowColor = s.neon
    c.shadowBlur = 18 * s.glow
    c.stroke()
    c.restore()
    c.fillStyle = 'white'
    c.font = '800 85px "Manrope Variable", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(String(counter), 0, 0, 225)
    c.restore()
    if (f > 0) {
      for (let i = 0; i < 3; i++) {
        const t = f - i * 0.124
        if (t < 0) continue
        c.globalAlpha = Math.max(0, 1 - t)
        circle(c, 0, 0, 137 + t * (710 - i * 90) * motion)
        c.strokeStyle = s.neon
        c.lineWidth = 7 - i * 2
        c.stroke()
        c.globalAlpha = 1
      }
    }
    if (dt > 0 || f > 0) {
      this.trail.copyWithin(2, 0)
      this.trail[0] = b.x * (1 + f * motion)
      this.trail[1] = b.y * (1 + f * motion)
      this.count = Math.min(40, this.count + 1)
      if (f === 0 && Math.random() < (0.3 + e.high) * motion * dt * 60)
        this.sparks.burst(b.x, b.y, (1 + e.peak * 8) * intensity, '#ffffff', 0.55)
    }
    c.globalAlpha = Math.max(0, 1 - f)
    for (let i = this.count - 1; i > 0; i--) {
      const a = (1 - i / 40) ** 2
      c.strokeStyle = 'rgba(255,247,255,' + a * (0.6 + e.high * 0.4) + ')'
      c.lineWidth = (1 + e.mid * 0.4) * a * 10
      c.beginPath()
      c.moveTo(this.trail[i * 2], this.trail[i * 2 + 1])
      c.lineTo(this.trail[i * 2 - 2], this.trail[i * 2 - 1])
      c.stroke()
    }
    comet(c, b.x * (1 + f * motion), b.y * (1 + f * motion), b.radius + 1, s.glow * (1 + e.peak))
    c.globalAlpha = 1
    this.sparks.draw(c, f > 0 ? frame : dt)
    if (this.age >= 0) this.age += frame
    return this.age >= 1.9 && elapsed >= duration
  }
}
