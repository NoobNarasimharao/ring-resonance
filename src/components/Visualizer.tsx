import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, SlidersHorizontal } from 'lucide-react'
import { PlaybackControls } from './PlaybackControls'
import { CanvasRenderer } from '../rendering/CanvasRenderer'
import type { Cover } from '../audio/Artwork'
import type { AudioEngine, Track } from '../audio/AudioEngine'
import type { Settings, Clip } from '../types'

type Props = {
  engine: AudioEngine
  track: Track
  cover?: Cover
  home: () => void
  update: (s: Settings) => void
  s: Settings
  clip: Clip
  done: () => void
  back: () => void
  settings: () => void
  restart: () => void
  fail: () => void
  renderError: () => void
}
export function Visualizer(props: Props) {
  const { engine, s, clip, settings, back, restart, fail } = props
  const [playing, setPlaying] = useState(true)
  const [hidden, setHidden] = useState(false)
  const [time, setTime] = useState(0)
  const [full, setFull] = useState(!!document.fullscreenElement)
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<CanvasRenderer | null>(null)
  const current = useRef(props)
  useEffect(() => {
    current.current = props
  })

  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  useEffect(() => {
    let id = 0,
      last = performance.now(),
      display = -1,
      dirty = true
    let previous: Settings | undefined, oldCover: Cover | undefined
    const observer = new ResizeObserver(() => {
      dirty = true
    })
    observer.observe(canvas.current!)
    // Don't let audio run ahead of suspended animation frames in a hidden tab.
    const onVisibility = () => {
      if (document.hidden && engine.playing) {
        engine.pause()
        setPlaying(false)
        setHidden(false)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    function animate(now: number) {
      const { s, done, renderError, track, cover } = current.current
      try {
        const scene = (renderer.current ??= new CanvasRenderer(
          canvas.current!,
          s,
          clip.length,
          track.title,
        ))
        const elapsed = display < 0 ? 0 : engine.elapsed
        const dt = Math.max(0, Math.min(0.12, (now - last) / 1000))
        last = now
        if (engine.playing || elapsed >= clip.length || dirty || previous !== s || oldCover !== cover) {
          dirty = false
          previous = s
          oldCover = cover
          const complete = scene.draw(
            elapsed,
            clip.length,
            engine.analyzer!.read(s.reactivity),
            s,
            dt,
            cover,
          )
          canvas.current!.dataset.remaining = String(scene.remaining)
          engine.follow(scene.gain)
          if (complete) {
            done()
            return
          }
        }
        if (Math.abs(elapsed - display) > 0.08 || !engine.playing) {
          setTime(elapsed)
          display = elapsed
          setPlaying(engine.playing)
        }
        id = requestAnimationFrame(animate)
      } catch (error) {
        console.error(error)
        renderError()
      }
    }
    id = requestAnimationFrame(animate)
    return () => {
      cancelAnimationFrame(id)
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [engine, clip])

  function toggle() {
    if (engine.playing) engine.pause()
    else if (engine.elapsed >= clip.length) restart()
    else engine.play(clip, false, renderer.current?.gain ?? s.startVolume, fail)
    setPlaying(engine.playing)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || (e.target as Element).closest('input,button,select'))
        return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
      if (e.key === 'Escape' || e.key === 'h') setHidden((v) => (e.key === 'h' ? !v : false))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) {
      try {
        await document.documentElement.requestFullscreen()
      } catch {
        setFull(true)
      }
    } else setFull((v) => !v)
  }
  return (
    <main className={'visual enter ' + (full ? 'full' : '')}>
      <canvas
        ref={canvas}
        className="absolute inset-0 size-full"
        aria-label="Ring simulation. Tap to steer the ball or reveal controls."
        onPointerDown={(e) => {
          if (hidden) setHidden(false)
          else renderer.current?.aim(e.nativeEvent.offsetX, e.nativeEvent.offsetY)
        }}
      />
      {!hidden && (
        <>
          <header>
            <div className="row gap-2">
              <button className="secondary" onClick={back}>
                <ArrowLeft />
                Change Segment
              </button>
              <button className="secondary" onClick={props.home}>
                Change Song
              </button>
            </div>
            <button className="secondary" onClick={settings}>
              <SlidersHorizontal />
              Settings
            </button>
          </header>
          <PlaybackControls
            volume={s.master}
            adjust={(value) => props.update({ ...s, master: value })}
            time={time}
            playing={playing}
            duration={clip.length}
            toggle={toggle}
            restart={restart}
            hide={() => setHidden(true)}
            full={full}
            fullscreen={fullscreen}
          />
        </>
      )}
    </main>
  )
}
