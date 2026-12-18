import { TAU } from './GlowEffects'
class Particle {
  x = 0
  y = 0
  vx = 0
  vy = 0
  life = 0
  age = 0
  size = 0
  color = ''
}
export class ParticleSystem {
  pool = Array.from({ length: 1600 }, () => new Particle())
  index = 0
  burst(x: number, y: number, count: number, color: string, force = 1, radial = false) {
    for (let i = 0; i < Math.round(count); i++) {
      const p = this.pool[this.index++ % this.pool.length]
      const a = TAU * Math.random(),
        v = (36 + Math.random() * 240) * force
      p.x = x
      p.y = y
      p.vx = Math.cos(a) * v
      p.vy = Math.sin(a) * v
      if (radial) {
        const d = 130 + Math.random() * 300
        p.x += Math.cos(a) * d
        p.y += Math.sin(a) * d
      }
      p.age = 0
      p.life = 0.24 + Math.random() * 0.55 * force
      p.color = Math.random() < 0.32 ? '#ffffff' : color
      p.size = (0.7 + Math.random() ** 3 * 3) * force
    }
  }
  draw(c: CanvasRenderingContext2D, dt: number) {
    for (const p of this.pool) {
      if (p.age >= p.life) continue
      p.age += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      c.globalAlpha = Math.max(0, 1 - p.age / p.life)
      c.strokeStyle = p.color
      c.lineWidth = p.size * c.globalAlpha + 0.2
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(p.x - p.vx * 0.026, p.y - p.vy * 0.026)
      c.stroke()
    }
    c.globalAlpha = 1
  }
}
