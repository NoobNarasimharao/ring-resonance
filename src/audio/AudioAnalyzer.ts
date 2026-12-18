import { clamp, type Energy } from '../types'

export class AudioAnalyzer {
  node: AnalyserNode
  private spectrum = new Uint8Array(1024)
  private wave = new Float32Array(2048)
  private last = 0
  private data: Energy = { bass: 0, mid: 0, high: 0, level: 0, peak: 0 }
  constructor(ctx: AudioContext) {
    this.node = ctx.createAnalyser()
    this.node.fftSize = 2048
    this.node.smoothingTimeConstant = 0.66
    this.node.maxDecibels = -18
  }
  read(sensitivity: number) {
    const { node, spectrum, wave, data } = this
    node.getByteFrequencyData(spectrum)
    node.getFloatTimeDomainData(wave)
    const bin = node.context.sampleRate / node.fftSize
    const band = (lo: number, hi: number) => {
      let sum = 0,
        count = 0
      for (let i = Math.ceil(lo / bin); i < Math.min(hi / bin, spectrum.length); i++) {
        sum += spectrum[i] ** 2
        count++
      }
      return clamp((Math.sqrt(sum / Math.max(count, 1)) / 210) * sensitivity)
    }
    let power = 0
    for (let i = 0; i < wave.length; i++) power += wave[i] * wave[i]
    const rms = Math.sqrt(power / wave.length)
    data.peak = Math.max(data.peak * 0.8, clamp((rms - this.last) * 9 * sensitivity))
    this.last += (rms - this.last) * 0.28
    data.level += (clamp(rms * 4 * sensitivity) - data.level) * 0.35
    data.bass += (band(30, 220) - data.bass) * 0.32
    data.mid += (band(220, 3200) - data.mid) * 0.32
    data.high += (band(3200, 14000) - data.high) * 0.32
    return data
  }
}
