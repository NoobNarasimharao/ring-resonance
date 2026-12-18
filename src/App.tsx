import { useCallback, useEffect, useRef, useState } from 'react'
import { SlidersHorizontal, RotateCcw, X, Music2, Scissors } from 'lucide-react'
import { AudioEngine, type Track } from './audio/AudioEngine'
import mark from './mark.svg?inline'
import { segment, type Settings } from './types'
import { AudioUploader, Artwork } from './components/AudioUploader'
import { WaveformSelector } from './components/WaveformSelector'
import { Visualizer } from './components/Visualizer'
import { SettingsPanel, initialSettings } from './components/SettingsPanel'

type Screen = 'home' | 'select' | 'play' | 'end'
export default function App() {
  const [engine] = useState(() => new AudioEngine())
  const [s, setSettings] = useState(initialSettings)
  const [screen, setScreen] = useState<Screen>('home')
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [track, setTrack] = useState<Track>()
  const [clip, edit] = useState(segment(30))
  const [run, setRun] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => () => engine.dispose(), [engine])
  const update = (value: Settings) => {
    setSettings(value)
    try {
      localStorage.setItem('ring-settings', JSON.stringify(value))
    } catch {
      /* Session only */
    }
  }
  const navigate = useCallback(
    (next: Screen) => {
      engine.reset()
      if (next === 'home') {
        engine.release()
        setTrack(undefined)
      }
      if (next !== 'play' && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      setScreen(next)
      setError('')
      setOpen(false)
    },
    [engine],
  )
  async function load(file?: File) {
    if (!file || busy) return
    navigate('home')
    setBusy(true)
    try {
      const song = await engine.load(file)
      setTrack(song)
      edit(segment(song.total))
      setScreen('select')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Audio unavailable. Try a smaller file.')
    } finally {
      setBusy(false)
    }
  }
  function fail() {
    setError('Playback was blocked. Press play to try again.')
  }
  function start() {
    engine.reset()
    engine.play(clip, false, 0, s.filter, fail)
    setRun((v) => v + 1)
    setScreen('play')
    setError('')
  }
  const home = () => navigate('home')
  const back = () => navigate('select')
  const settings = () => setOpen(true)
  return (
    <div
      className={'shell ' + screen + (s.reduced ? ' reduce' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (screen === 'home') setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        if (screen === 'home') void load(e.dataTransfer.files[0])
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
        onChange={(e) => {
          void load(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {screen !== 'play' && <Artwork reduced={s.reduced} />}
      <header style={{ display: screen === 'play' ? 'none' : undefined }}>
        <button className="brand" onClick={home} disabled={busy}>
          <img src={mark} width="36" alt="" />
          Ring Resonance
        </button>
        <button className="secondary" onClick={settings}>
          <SlidersHorizontal />
          Settings
        </button>
      </header>
      {screen === 'home' && (
        <AudioUploader choose={() => input.current?.click()} busy={busy} drag={drag} />
      )}
      {screen === 'select' && track && (
        <WaveformSelector {...{ engine, track, clip, edit, start, fail }} back={home} />
      )}
      {screen === 'play' && (
        <Visualizer
          key={run}
          {...{ engine, clip, s, back, settings, fail }}
          restart={start}
          done={() => navigate('end')}
          renderError={() => {
            back()
            setError('Canvas unavailable. Try lowering graphics quality or closing other tabs.')
          }}
        />
      )}
      {screen === 'end' && (
        <main className="finish enter">
          <div className="eyebrow">Experience complete</div>
          <h1>Resonance</h1>
          <p className="truncate">{track?.name}</p>
          <button className="primary" onClick={start}>
            <RotateCcw />
            Replay
          </button>
          <div className="flex flex-wrap justify-center gap-4">
            <button className="link" onClick={back}>
              <Scissors />
              Change Segment
            </button>
            <button className="link" onClick={home}>
              <Music2 />
              Change Song
            </button>
          </div>
        </main>
      )}
      {open && <SettingsPanel {...{ s, update }} close={() => setOpen(false)} />}
      {error && (
        <div className="notice" role="alert">
          {error}
          <button className="icon" onClick={() => setError('')} aria-label="Dismiss">
            <X />
          </button>
        </div>
      )}
    </div>
  )
}
