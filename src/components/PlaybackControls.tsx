import { useState } from 'react'
import { EyeOff, Maximize, Minimize, Play, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import type { AudioEngine } from '../audio/AudioEngine'
import { stamp } from '../types'

type Props = {
  engine: AudioEngine
  time: number
  duration: number
  playing: boolean
  toggle: () => void
  restart: () => void
  hide: () => void
  full: boolean
  fullscreen: () => void
}
export function PlaybackControls({
  engine,
  time,
  duration,
  playing,
  toggle,
  restart,
  hide,
  full,
  fullscreen,
}: Props) {
  const [volume, setVolume] = useState(engine.volume)
  const adjust = (n: number) => {
    setVolume(n)
    engine.setVolume(n)
  }
  return (
    <div className="playback enter">
      <button className="icon" aria-label="Restart" onClick={restart}>
        <RotateCcw />
      </button>
      <button className="round" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
        {playing ? <Pause /> : <Play />}
      </button>
      <span className="clock">
        {stamp(time)} / {stamp(duration)}
      </span>
      <button
        className="icon"
        aria-label={volume ? 'Mute' : 'Unmute'}
        onClick={() => adjust(volume ? 0 : 0.72)}
      >
        {volume ? <Volume2 /> : <VolumeX />}
      </button>
      <input
        type="range"
        min="0"
        max="1"
        step=".01"
        value={volume}
        aria-label="Volume"
        onChange={(e) => adjust(+e.target.value)}
      />
      <button className="icon" aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={fullscreen}>
        {full ? <Minimize /> : <Maximize />}
      </button>
      <button className="icon" aria-label="Hide controls" onClick={hide}>
        <EyeOff />
      </button>
    </div>
  )
}
