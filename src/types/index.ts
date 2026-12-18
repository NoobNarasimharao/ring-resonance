export type Clip = { start: number; length: number }
export type Energy = { bass: number; mid: number; high: number; level: number; peak: number }
export const defaults = {
  counter: 2000,
  rings: 7,
  rotation: 1,
  gap: 65,
  speed: 1,
  particles: 1,
  glow: 1,
  reactivity: 1,
  filter: 1,
  background: '#381757',
  neon: '#ff254c',
  reduced: false,
  quality: 'High',
}
export type Settings = typeof defaults
export const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n))
export function segment(total: number, start = 0, length = 30): Clip {
  length = Math.min(total, clamp(length, 30, 40))
  return { start: clamp(start, 0, total - length), length }
}
export function stamp(sec: number, precise = false) {
  const t = Math.floor(sec * 10 + 0.00001)
  return (
    Math.floor(t / 600) +
    ':' +
    String(Math.floor(t / 10) % 60).padStart(2, '0') +
    (precise ? '.' + (t % 10) : '')
  )
}
