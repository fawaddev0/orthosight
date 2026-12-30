import { useEffect, useState } from 'react'
import { Pause, Play, RotateCcw, X } from 'lucide-react'

const HOLD_SECONDS = 10

const landmarks = [[342, 292], [555, 337], [753, 329], [613, 313], [601, 512], [461, 373]]

export function TrackingPhoto({ preview = false }: { preview?: boolean }) {
  return <div className="os-preview-image">
    <img src="/landing/stretch.webp" width="1536" height="1024" loading={preview ? 'eager' : 'lazy'}
      alt="Shoulder, elbow, and wrist positions during a crossover arm stretch" />
    <svg viewBox="0 0 1000 667" aria-hidden="true">
      <path d="M342 292 555 337 753 329 M613 313 601 512 461 373" pathLength="1" fill="none" stroke="currentColor" strokeWidth="3" />
      {landmarks.map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill="currentColor" stroke="white" strokeWidth="2" />)}
    </svg>
  </div>
}

export function MotionPreview({ onClose }: { onClose: () => void }) {
  const [seconds, setSeconds] = useState(0)
  const [playing, setPlaying] = useState(true)
  const complete = seconds >= HOLD_SECONDS
  useEffect(() => {
    if (!playing || complete) return
    const timer = window.setInterval(() => setSeconds(value => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [playing, complete])

  return <div className="os-preview">
    <div className="os-preview-title">
      <span>Motion tracking demo</span>
      <button type="button" aria-label="Close demo" onClick={onClose}><X /></button>
    </div>
    <TrackingPhoto preview />
    <div className="os-preview-status">
      <button type="button" aria-label={complete ? 'Replay demo' : playing ? 'Pause demo' : 'Play demo'}
        onClick={() => {
          if (complete) { setSeconds(0); setPlaying(true) }
          else setPlaying(!playing)
        }}>
        {complete ? <RotateCcw /> : playing ? <Pause /> : <Play />}
      </button>
      <div>
        <strong>Crossover arm stretch</strong>
        <p role="status">{complete ? 'Hold complete · 1 rep counted' : playing ? 'Tracking position · Hold' : 'Paused'}</p>
      </div>
      <span>{HOLD_SECONDS - seconds}s</span>
    </div>
    <progress aria-label="Hold progress" value={seconds} max={HOLD_SECONDS} />
  </div>
}
