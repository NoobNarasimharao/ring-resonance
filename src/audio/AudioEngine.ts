import type { Clip } from '../types'
import { AudioAnalyzer } from './AudioAnalyzer'
import { ProgressiveFilter } from './ProgressiveFilter'
import { peaks } from './WaveformGenerator'

export class AudioEngine {
  private ctx?: AudioContext
  private output?: GainNode
  analyzer?: AudioAnalyzer
  filter?: ProgressiveFilter
  private buffer?: AudioBuffer
  private source?: AudioBufferSourceNode
  private offset = 0
  private startTime = 0
  private length = 0
  private looping = false
  private envelope?: GainNode
  volume = 0.72

  async load(file: File) {
    this.release()
    if (!file.size || file.size > 160 * 1024 * 1024)
      throw Error('Choose a non-empty audio file under 160 MB.')
    if (!window.AudioContext)
      throw Error('This browser does not support Web Audio. Try a recent browser.')
    const ctx = (this.ctx ??= new AudioContext())
    if (!this.output) {
      this.output = ctx.createGain()
      this.output.gain.value = this.volume
      this.output.connect(ctx.destination)
      this.analyzer = new AudioAnalyzer(ctx)
      this.filter = new ProgressiveFilter(ctx, this.analyzer.node, this.output)
    }
    try {
      const decoded = await ctx.decodeAudioData(await file.arrayBuffer())
      if (!decoded.length || !Number.isFinite(decoded.duration)) throw Error()
      const waveform = peaks(decoded)
      this.buffer = decoded
      return { name: file.name, total: decoded.duration, waveform }
    } catch {
      throw Error('Could not decode this file. Try a smaller song or a browser-supported MP3 or WAV.')
    }
  }

  get playing() {
    return !!this.source
  }
  get elapsed() {
    if (!this.source || !this.ctx) return this.offset
    const time = this.offset + Math.max(0, this.ctx.currentTime - this.startTime)
    return this.looping ? time % this.length : Math.min(time, this.length)
  }
  setVolume(value: number) {
    this.volume = value
    if (this.ctx) this.output?.gain.setTargetAtTime(value, this.ctx.currentTime, 0.015)
  }
  play(clip: Clip, loop = false, progress = 1, intensity = 0, onError?: () => void) {
    const ctx = this.ctx
    if (!ctx || !this.buffer || !this.analyzer) return
    if (this.playing) this.pause()
    if (this.offset >= clip.length) this.offset = 0
    const source = ctx.createBufferSource()
    const envelope = ctx.createGain()
    this.filter?.set(progress, intensity, true)
    source.buffer = this.buffer
    source.loop = loop
    source.loopStart = clip.start
    source.loopEnd = clip.start + clip.length
    source.connect(envelope).connect(this.analyzer.node)
    const remaining = clip.length - this.offset
    const now = ctx.currentTime
    const fade = Math.min(0.008, remaining / 3)
    envelope.gain.setValueAtTime(0, now).linearRampToValueAtTime(1, now + fade)
    if (!loop)
      envelope.gain.setValueAtTime(1, now + remaining - fade).linearRampToValueAtTime(0, now + remaining)
    this.length = clip.length
    this.startTime = now
    this.looping = loop
    this.source = source
    this.envelope = envelope
    source.onended = () => {
      source.disconnect()
      envelope.disconnect()
      if (this.source === source) {
        this.offset = clip.length
        this.source = undefined
        this.envelope = undefined
      }
    }
    ctx.resume().catch(() => {
      if (this.source === source) {
        this.pause()
        onError?.()
      }
    })
    if (loop) source.start(now, clip.start + this.offset)
    else source.start(now, clip.start + this.offset, remaining)
  }
  pause() {
    this.offset = this.elapsed
    if (this.source && this.ctx) {
      const now = this.ctx.currentTime
      const gain = this.envelope!.gain
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(gain.value, now).linearRampToValueAtTime(0, now + 0.005)
      this.source.stop(now + 0.005)
      this.source = undefined
      this.envelope = undefined
    }
  }
  reset() {
    this.pause()
    this.offset = 0
  }
  release() {
    this.reset()
    this.buffer = undefined
  }
  dispose() {
    this.release()
    void this.ctx?.close()
  }
}
export type Track = Awaited<ReturnType<AudioEngine['load']>>
