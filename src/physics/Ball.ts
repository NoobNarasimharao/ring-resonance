export class Ball {
  x = 158
  y = 0
  vx = 274
  vy = -235
  radius = 6
  setSpeed(speed: number) {
    const scale = speed / Math.max(0.001, Math.hypot(this.vx, this.vy))
    this.vx *= scale
    this.vy *= scale
  }
}
