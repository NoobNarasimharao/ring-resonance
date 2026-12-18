import type { Ball } from './Ball'
import type { Ring } from './Ring'

function reflect(b: Ball, nx: number, ny: number, depth: number, surface = 0) {
  b.x += nx * (depth + 0.001)
  b.y += ny * (depth + 0.001)
  const normal = b.vx * nx + b.vy * ny - surface
  if (normal >= 0) return false
  b.vx -= 2 * normal * nx
  b.vy -= 2 * normal * ny
  return true
}

export function wall(b: Ball, r: number, outer = false) {
  const d = Math.hypot(b.x, b.y)
  const sign = outer ? -1 : 1
  const depth = b.radius + (r - d) * sign
  return depth > 0 && reflect(b, (sign * b.x) / d, (sign * b.y) / d, depth)
}

// Closest point on the arc centerline. Inside the opening this is a moving,
// round end cap. Reflect in its rest frame, then return to world space.
export function collide(b: Ball, ring: Ring, gap: number, omega: number) {
  const d = Math.hypot(b.x, b.y)
  const clearance = b.radius + ring.thickness / 2
  if (Math.abs(d - ring.radius) >= clearance) return false
  const delta = Math.atan2(b.y, b.x) - ring.angle
  const a = Math.atan2(Math.sin(delta), Math.cos(delta))
  if (Math.abs(a) >= gap / 2) {
    const sign = d >= ring.radius ? 1 : -1
    return reflect(b, (sign * b.x) / d, (sign * b.y) / d, clearance - Math.abs(d - ring.radius))
  }
  const tip = ring.angle + (a < 0 ? -gap : gap) / 2
  const x = Math.cos(tip) * ring.radius,
    y = Math.sin(tip) * ring.radius
  const distance = Math.hypot(b.x - x, b.y - y)
  if (distance >= clearance) return false
  const nx = distance ? (b.x - x) / distance : Math.cos(tip) * ring.side
  const ny = distance ? (b.y - y) / distance : Math.sin(tip) * ring.side
  return reflect(b, nx, ny, clearance - distance, omega * (x * ny - y * nx))
}
