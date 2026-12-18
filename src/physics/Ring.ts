export class Ring {
  angle: number
  spin: number
  omega: number
  band = 0
  flash = 0
  escapedAt = -1
  constructor(
    public radius: number,
    public thickness: number,
    index: number,
    phase: number,
  ) {
    this.band = index
    this.angle = phase + index * 2.4
    this.spin = (index % 2 ? -1 : 1) * (0.42 + 0.12 * ((index * 3) % 5))
    this.omega = this.spin
  }
}
