export const TAU = Math.PI * 2
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function circle(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  start = 0,
  end = TAU,
) {
  c.beginPath()
  c.arc(x, y, r, start, end)
}
export function light(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1,
) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.25, color + '73')
  g.addColorStop(1, color + '00')
  const before = c.globalAlpha
  c.globalAlpha *= alpha
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.globalAlpha = before
}
export function comet(c: CanvasRenderingContext2D, x: number, y: number, r: number, glow = 1) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  light(c, x, y, r * 6, '#a289ff', Math.min(1, 0.6 * glow))
  light(c, x, y, r * 2.6, '#f9edff', Math.min(1, glow))
  c.fillStyle = 'white'
  circle(c, x, y, r)
  c.fill()
  c.restore()
}
