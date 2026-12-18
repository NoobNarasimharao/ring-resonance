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
  c.save()
  c.beginPath()
  // Each band has a different gap. Build its two circular edges directly
  // so a change in angle never draws a chord through the playable center.
  for (let i = first.band; i < field.bands.length; i++) {
    const band = field.bands[i]
    const next = field.bands[i + 1]
    const inside = i === first.band ? inner : band.radius - field.pitch / 2
    const outside = next ? next.radius - field.pitch / 2 + 0.35 : outer
    const start = band.angle + half,
      end = band.angle + TAU - half
    c.moveTo(inside * Math.cos(start), inside * Math.sin(start))
    c.arc(0, 0, inside, start, end)
    c.arc(0, 0, outside, end, start, true)
    c.closePath()
  }
  c.fillStyle = '#070411'
  c.fill()
  const hit = Math.exp(-Math.max(0, elapsed - w.lastHit) * 8)
  c.save()
  c.lineWidth = 1.2 + e.level * 0.9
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
  c.strokeStyle = hit > 0.34 ? '#ff365d' : '#fcf5ff'
  c.stroke()
  c.restore()
}
