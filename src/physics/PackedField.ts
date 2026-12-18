import type { Ball } from './Ball'
import { Ring } from './Ring'
import type { Settings } from '../types'

// Subpixel neighbours share a rotation, so a visible opening has enough depth
// for the ball to travel through it. Each layer is still cleared individually.
export class PackedField {
  readonly rings: Ring[]
  readonly pitch: number
  readonly bands: Ring[] = []
  constructor(s: Settings, phase: number, outer: number) {
    this.pitch = (s.spacing * 6 + s.thickness * 4) / s.rings
    const count = Math.min(9, Math.floor((s.rings * this.pitch) / (2 * s.radius + 5)))
    this.rings = Array.from({ length: s.rings }, (_, i) => {
      const band = Math.floor((i * count) / s.rings)
      const ring = new Ring(outer - this.pitch * (s.rings - 1 - i), this.pitch, i, phase)
      ring.band = band
      if (!this.bands[band]) this.bands.push(new Ring(ring.radius, this.pitch, band, phase))
      this.orient(ring)
      return ring
    })
  }
  // Select the nearest layer on the radial side of an opening. Applying
  // penetration correction to every overlapping tip in succession would
  // multiply a single impact by the number of subpixel layers.
  closest(index: number, cleared: number, b: Ball, gap: number) {
    const band = this.bands[index]
    const first = Math.max(cleared, Math.ceil((index * this.rings.length) / this.bands.length))
    const last = Math.ceil(((index + 1) * this.rings.length) / this.bands.length) - 1
    const delta = Math.atan2(b.y, b.x) - band.angle
    const a = Math.atan2(Math.sin(delta), Math.cos(delta))
    let layer = first
    if (Math.abs(a) < gap / 2) {
      const tip = band.angle + (Math.sign(a) * gap) / 2
      const projected = b.x * Math.cos(tip) + b.y * Math.sin(tip)
      layer = Math.min(
        last,
        Math.max(first, Math.round((projected - this.rings[0].radius) / this.pitch)),
      )
    }
    const ring = this.rings[layer]
    this.orient(ring)
    return ring
  }
  orient(ring: Ring) {
    const band = this.bands[ring.band]
    ring.angle = band.angle
    ring.omega = band.omega
  }
}
