import { useEffect, useRef } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { defaults, type Settings } from '../types'
const ranges = [
  ['counter', 'Initial counter', 100, 9000, 100],
  ['rings', 'Number of rings', 3, 9, 1],
  ['rotation', 'Rotation speed', 0.2, 2, 0.1],
  ['gap', 'Gap size', 24, 140, 1],
  ['speed', 'Ball speed', 0.4, 2, 0.1],
  ['particles', 'Particle intensity', 0, 1.5, 0.1],
  ['glow', 'Glow intensity', 0, 2, 0.1],
  ['reactivity', 'Audio reactivity', 0, 2, 0.1],
  ['filter', 'Audio filter intensity', 0, 1, 0.05],
] as const
const qualities = ['Low', 'Medium', 'High', 'Ultra']
export function initialSettings() {
  const value = { ...defaults, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }
  try {
    const saved = JSON.parse(localStorage.getItem('ring-settings') || '{}')
    for (const [key, , min, max] of ranges) {
      if (Number.isFinite(saved[key]) && saved[key] >= min && saved[key] <= max)
        value[key] = key === 'rings' ? Math.round(saved[key]) : saved[key]
    }
    for (const key of ['neon', 'background'] as const)
      if (/^#[0-9a-f]{6}$/i.test(saved[key])) value[key] = saved[key]
    if (qualities.includes(saved.quality)) value.quality = saved.quality
    if (typeof saved.reduced === 'boolean') value.reduced = saved.reduced
  } catch {
    /* Storage can be disabled. */
  }
  return value
}
export function SettingsPanel({
  s,
  update,
  close,
}: {
  s: Settings
  update: (value: Settings) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      className="settings"
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
      aria-label="Settings"
    >
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2>Settings</h2>
          <button className="icon" aria-label="Close settings" onClick={close}>
            <X />
          </button>
        </div>
        {ranges.map(([key, label, min, max, step]) => (
          <label key={key}>
            <span className="flex justify-between">
              {label}
              <b>
                {s[key]}
                {key === 'gap' ? '°' : ''}
              </b>
            </span>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={s[key]}
              onChange={(e) => update({ ...s, [key]: +e.target.value })}
            />
          </label>
        ))}
        <label className="row">
          Muffled intro
          <input
            type="checkbox"
            checked={s.filter > 0}
            onChange={(e) => update({ ...s, filter: e.target.checked ? 1 : 0 })}
          />
        </label>
        <label className="row">
          Background color
          <input
            type="color"
            value={s.background}
            onChange={(e) => update({ ...s, background: e.target.value })}
          />
        </label>
        <label className="row">
          Primary neon color
          <input type="color" value={s.neon} onChange={(e) => update({ ...s, neon: e.target.value })} />
        </label>
        <label className="row">
          Reduced motion
          <input
            type="checkbox"
            checked={s.reduced}
            onChange={(e) => update({ ...s, reduced: e.target.checked })}
          />
        </label>
        <label className="row">
          Graphics quality
          <select value={s.quality} onChange={(e) => update({ ...s, quality: e.target.value })}>
            {qualities.map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
        </label>
        <button className="secondary justify-center" onClick={() => update(defaults)}>
          <RotateCcw size={16} />
          Reset to Reference Style
        </button>
      </section>
    </dialog>
  )
}
