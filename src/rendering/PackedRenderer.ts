import type { PhysicsEngine } from '../physics/PhysicsEngine'
import type { Energy, Settings } from '../types'
import { circle, TAU, random } from './GlowEffects'

// Fill the union in a single pass. Independent subpixel strokes would leak
// the background through partially covered edge pixels at every boundary.
export function drawPacked(
  c: CanvasRenderingContext2D,
  w: PhysicsEngine,
  s: Settings,
  e: Energy,
  elapsed: number,
) {
  const field = w.packed!
  const rings = field.rings
  const first = rings[w.cleared]
  if (!first) return
  const last = rings[rings.length - 1]
  const half = (s.gap * Math.PI) / 360
  const inner = first.radius - field.pitch / 2,
    outer = last.radius + field.pitch / 2
  const stride = Math.max(1, Math.floor(1.3 / field.pitch))
  const edge = (start: number, end: number, step: number, side: number) => {
    for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
      const ring = rings[i]
      field.orient(ring)
      const a = ring.angle + side * half
      const from = ring.radius - (Math.sign(step) * field.pitch) / 2
      const to = ring.radius + (Math.sign(step) * field.pitch) / 2
      c.lineTo(Math.cos(a) * from, Math.sin(a) * from)
      if (stride === 1) c.lineTo(Math.cos(a) * to, Math.sin(a) * to)
    }
  }
  field.orient(first)
  field.orient(last)
  c.save()
  c.beginPath()
  c.arc(0, 0, inner, first.angle + half, first.angle + TAU - half)
  edge(w.cleared, rings.length - 1, stride, -1)
  c.arc(0, 0, outer, last.angle - half, last.angle + half - TAU, true)
  edge(rings.length - 1, w.cleared, -stride, 1)
  c.closePath()
  c.fillStyle = '#070411'
  c.fill()
  const hit = Math.exp(-Math.max(0, elapsed - w.lastHit) * 8)
  c.save()
  c.lineWidth = 2 + e.level * 1.5
  c.strokeStyle = s.neon
  c.shadowColor = s.neon
  c.shadowBlur = s.quality === 'Low' ? 0 : 10
  c.stroke()
  c.restore()
  c.clip()
  const gloss = c.createRadialGradient(0, 0, inner, 0, 0, outer)
  for (const [at, opacity] of [
    [0, '85'],
    [0.08, '21'],
    [0.28, '09'],
    [0.57, '33'],
    [0.78, '13'],
    [0.98, '26'],
    [1, '77'],
  ] as const)
    gloss.addColorStop(at, s.neon + opacity)
  c.fillStyle = gloss
  c.fillRect(-460, -460, 920, 920)
  const angle = 0.15 * elapsed * (s.reduced ? 0 : 1)
  const x = Math.cos(angle) * outer,
    y = Math.sin(angle) * outer
  const sheen = c.createLinearGradient(-x, -y, x, y)
  sheen.addColorStop(0, '#0301076b')
  sheen.addColorStop(0.32, '#030107a4')
  sheen.addColorStop(0.48, '#d4bbff16')
  sheen.addColorStop(0.65, '#0301078a')
  sheen.addColorStop(1, '#754da524')
  c.fillStyle = sheen
  c.fillRect(-460, -460, 920, 920)
  const rand = random(1823)
  const increment = Math.max(1, Math.round((s.quality === 'Low' ? 3.3 : 1.85) / field.pitch))
  for (let i = rings.length - 1; i >= w.cleared; i -= increment) {
    const ring = rings[i]
    field.orient(ring)
    const rad = ring.radius
    circle(c, 0, 0, rad)
    c.lineWidth = 0.65 + rand() * 0.85
    c.strokeStyle = s.neon
    c.globalAlpha = 0.07 + rand() * 0.31 + 0.1 * e.high
    c.stroke()
    const start = ring.angle + half
    circle(c, 0, 0, rad, start, start + 0.03 + rand() * 0.54)
    c.globalAlpha = 0.13 + rand() * 0.35
    c.stroke()
    if (s.textured) {
      const a = ring.angle + rand() * TAU
      circle(c, 0, 0, rad, a, a + 0.3 + rand())
      c.lineWidth = 1 + rand() * 4
      c.strokeStyle = '#050308'
      c.globalAlpha = 0.76
      c.stroke()
    }
  }
  c.globalAlpha = 1
  circle(c, 0, 0, inner)
  c.lineWidth = 4 + hit * 6 + e.bass * 3
  c.strokeStyle = '#fcf5ff'
  c.stroke()
  c.restore()
}
