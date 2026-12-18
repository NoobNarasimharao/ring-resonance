import { useRef, useState, useEffect, type PointerEvent } from 'react'
import {
  Play,
  Pause,
  Repeat,
  SkipBack,
  SkipForward,
  ZoomIn,
  ZoomOut,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react'
import type { AudioEngine, Track } from '../audio/AudioEngine'
import { segment, stamp, clamp, type Clip } from '../types'
import { Privacy } from './AudioUploader'

type Props = {
  track: Track
  children: React.ReactNode
  engine: AudioEngine
  clip: Clip
  edit: (c: Clip) => void
  start: () => void
  back: () => void
  fail: () => void
}
type Mode = 'start' | 'end' | 'move' | 'scroll'

export function WaveformSelector({ track, engine, clip, edit, start, back, fail, children }: Props) {
  const { total, waveform } = track
  const [loop, setLoop] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [cursor, setCursor] = useState(0)
  const [span, setSpan] = useState(Math.min(total, 90))
  const [view, setView] = useState(clamp(clip.start - (span - clip.length) / 2, 0, total - span))
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ mode: Mode; x: number; prev: Clip; view: number; width: number } | null>(null)
  const end = clip.start + clip.length
  const left = ((clip.start - view) / span) * 100
  const width = (clip.length / span) * 100

  useEffect(() => {
    const el = canvas.current!
    const paint = () => {
      const w = el.clientWidth,
        h = el.clientHeight,
        dpr = Math.min(devicePixelRatio, 2)
      el.width = w * dpr
      el.height = h * dpr
      const c = el.getContext('2d')!
      c.scale(dpr, dpr)
      const bar = w < 540 ? 3 : 4
      for (let x = 0; x < w; x += bar) {
        const t = view + (span * x) / w
        const first = Math.floor((t / total) * waveform.length)
        const last = Math.min(
          waveform.length,
          Math.ceil(((t + (span * bar) / w) / total) * waveform.length),
        )
        let peak = 0
        for (let i = first; i < last; i++) peak = Math.max(peak, waveform[i])
        const size = Math.max(2, peak * h * 0.84)
        c.fillStyle = t >= clip.start && t <= end ? '#eee6ff' : '#685889'
        c.fillRect(x, (h - size) / 2, bar - 1.6, size)
      }
    }
    const ro = new ResizeObserver(paint)
    ro.observe(el)
    paint()
    return () => ro.disconnect()
  }, [waveform, view, span, clip.start, end, total])

  useEffect(() => {
    if (!playing) return
    let id = 0
    function tick() {
      setCursor(engine.elapsed)
      if (engine.playing) id = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    tick()
    return () => cancelAnimationFrame(id)
  }, [engine, playing])

  function change(next: Clip, center = true) {
    engine.reset()
    setPlaying(false)
    setCursor(0)
    edit(next)
    if (center) setView(clamp(next.start + (next.length - span) / 2, 0, total - span))
  }
  function zoom(newSpan: number) {
    const size = clamp(newSpan, Math.min(total, 42), total)
    setSpan(size)
    setView(clamp(clip.start + (clip.length - size) / 2, 0, total - size))
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return
    const mode =
      ((e.target as HTMLElement).closest<HTMLElement>('[data-mode]')?.dataset.mode as Mode) || 'scroll'
    const rect = e.currentTarget.getBoundingClientRect()
    drag.current = { mode, x: e.clientX, prev: clip, view, width: rect.width }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || !e.isPrimary) return
    const delta = ((e.clientX - d.x) * span) / d.width
    const { start, length } = d.prev
    if (d.mode === 'scroll') {
      setView(clamp(d.view - delta, 0, total - span))
      return
    }
    let next: Clip
    if (d.mode === 'move') next = segment(total, start + delta, length)
    else if (d.mode === 'start') {
      const len = Math.min(start + length, clamp(length - delta, 30, 40))
      next = segment(total, start + length - len, len)
    } else next = segment(total, start, Math.min(total - start, clamp(length + delta, 30, 40)))
    change(next, false)
    if (next.start < view) setView(next.start)
    else if (next.start + next.length > view + span) setView(next.start + next.length - span)
  }
  function preview() {
    if (playing) engine.pause()
    else {
      if (left < 0 || left + width > 100) zoom(Math.min(span, clip.length * 2))
      engine.play(clip, loop, 1, fail)
    }
    setPlaying(engine.playing)
  }
  const short = total < 30
  return (
    <main className="studio enter">
      {children}
      <section className="editor card">
        <button className="link" onClick={back}>
          <ArrowLeft size={16} />
          Change Song
        </button>
        <h1>Choose your segment</h1>
        <div className="flex items-center justify-between gap-2 mt-5">
          <strong className="times">
            {stamp(clip.start, true)} – {stamp(end, true)}
          </strong>
          <div className="flex items-center">
            <button
              className="icon"
              disabled={span >= total}
              aria-label="Zoom out"
              onClick={() => zoom(span * 1.6)}
            >
              <ZoomOut />
            </button>
            <button
              className="icon"
              disabled={span <= 42}
              aria-label="Zoom in"
              onClick={() => zoom(span / 1.6)}
            >
              <ZoomIn />
            </button>
          </div>
        </div>
        <div
          className="wave"
          onPointerDown={down}
          onPointerMove={move}
          onPointerCancel={() => (drag.current = null)}
          onPointerUp={(e) => {
            const d = drag.current
            if (d?.mode === 'scroll' && Math.abs(e.clientX - d.x) < 4) {
              const t =
                view + ((e.clientX - e.currentTarget.getBoundingClientRect().left) / d.width) * span
              change(segment(total, t - clip.length / 2, clip.length), false)
            }
            drag.current = null
          }}
          onWheel={(e) => setView(clamp(view + (e.deltaX || e.deltaY) * span * 0.001, 0, total - span))}
        >
          <canvas ref={canvas} aria-label="Audio waveform" />
          <div className="window" data-mode="move" style={{ left: left + '%', width: width + '%' }}>
            {!short && (
              <>
                <span data-mode="start" className="handle" />
                <span data-mode="end" className="handle right" />
              </>
            )}
            <i style={{ left: (cursor / clip.length) * 100 + '%' }} />
          </div>
        </div>
        {total > span && (
          <input
            className="scroll"
            aria-label="Scroll waveform"
            type="range"
            min="0"
            max={total - span}
            step="any"
            value={view}
            onChange={(e) => setView(+e.target.value)}
          />
        )}
        <div className="transport flex items-center justify-between">
          <span>{stamp(cursor, true)}</span>
          <div className="flex items-center gap-2">
            <button
              className="icon"
              aria-label="Previous segment"
              disabled={clip.start <= 0}
              onClick={() => change(segment(total, clip.start - clip.length, clip.length))}
            >
              <SkipBack />
            </button>
            <button
              className="round"
              aria-label={playing ? 'Pause preview' : 'Play preview'}
              onClick={preview}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              className="icon"
              aria-label="Next segment"
              disabled={end >= total}
              onClick={() => change(segment(total, end, clip.length))}
            >
              <SkipForward />
            </button>
          </div>
          <button
            className="icon"
            aria-label="Loop preview"
            aria-pressed={loop}
            onClick={() => {
              if (playing) {
                engine.pause()
                engine.play(clip, !loop, 1, fail)
              }
              setLoop(!loop)
            }}
          >
            <Repeat />
          </button>
        </div>
        {short ? (
          <p className="note">
            This song is shorter than 30 seconds. The full {total.toFixed(1)} seconds will play.
          </p>
        ) : (
          <>
            <label className="row">
              Clip duration <b>{+clip.length.toFixed(2)} s</b>
            </label>
            <input
              type="range"
              aria-label="Clip duration"
              min={30}
              max={Math.min(40, total)}
              step={1}
              value={clip.length}
              onChange={(e) => change(segment(total, clip.start, +e.target.value))}
            />
            <div className="row text-xs text-violet-200/70">
              <span>30 s</span>
              <span>{+Math.min(40, total).toFixed(1)} s</span>
            </div>
            <input
              className="sr-only focus:not-sr-only"
              type="range"
              aria-label="Segment start"
              min={0}
              max={total - clip.length}
              step={0.1}
              value={clip.start}
              onChange={(e) => change(segment(total, +e.target.value, clip.length))}
            />
          </>
        )}
        <button className="primary" onClick={start}>
          Start Visualization <ArrowRight />
        </button>
        <Privacy />
      </section>
    </main>
  )
}
