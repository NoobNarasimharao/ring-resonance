export class Ring {
  angle: number
  radius: number
  spin: number
  thickness = 7
  flash = 0
  side = -1
  constructor(index: number, count: number) {
    this.radius = 184 + (232 * index) / (count - 1)
    this.angle = index ? index * 2.4 : -0.2
    this.spin = (index % 2 ? -1 : 1) * (0.34 + 0.11 * ((index * 3) % 5))
  }
}
