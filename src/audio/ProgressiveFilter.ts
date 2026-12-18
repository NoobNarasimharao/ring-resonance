import { clamp } from '../types'

export function cutoff(progress: number, nyquist: number) {
  const f = [220, 800, 2500, 8000, nyquist]
  const t = clamp(progress) * 4
  const i = Math.min(3, Math.floor(t))
  return Math.min(nyquist, f[i] * (f[i + 1] / f[i]) ** (t - i))
}

export class ProgressiveFilter {
  low: BiquadFilterNode
  dry: GainNode
  wet: GainNode
  constructor(
    private ctx: AudioContext,
    input: AudioNode,
    output: AudioNode,
  ) {
    this.low = ctx.createBiquadFilter()
    this.low.type = 'lowpass'
    this.low.Q.value = -3
    this.dry = ctx.createGain()
    this.wet = ctx.createGain()
    input.connect(this.low).connect(this.wet).connect(output)
    input.connect(this.dry).connect(output)
  }
  set(progress: number, intensity: number, immediate = false) {
    const mix = intensity * clamp((1 - progress) * 12)
    const set = (param: AudioParam, value: number) => {
      if (immediate) {
        param.cancelScheduledValues(this.ctx.currentTime)
        param.setValueAtTime(value, this.ctx.currentTime)
      } else param.setTargetAtTime(value, this.ctx.currentTime, 0.025)
    }
    set(this.low.frequency, cutoff(progress, this.ctx.sampleRate / 2))
    set(this.dry.gain, 1 - mix)
    set(this.wet.gain, mix)
  }
}
