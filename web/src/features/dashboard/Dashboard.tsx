import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Toast } from '../../components/Toast'
import { ToastQueue } from '../../components/ToastQueue'
import { loadPlaylist, type Playlist } from './playlist'

export function Dashboard({ userId, fullName, notice, dismissNotice, onStart }: { userId: string; fullName: string; notice: string; dismissNotice: () => void; onStart: () => void }) {
  const list = useRef<HTMLOListElement>(null)
  const [playlist, setPlaylist] = useState<Playlist | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void loadPlaylist(userId).then((value) => { if (active) { setPlaylist(value); setStatus('ready') } }).catch(() => { if (active) setStatus('error') })
    return () => { active = false }
  }, [userId, attempt])
  useEffect(() => {
    if (!playlist?.exercises.length || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const context = gsap.context(() => gsap.fromTo('li', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .42, stagger: .07, clearProps: 'opacity,transform' }), list)
    return () => context.revert()
  }, [playlist])
  return <main className="dashboard"><div className="dashboard-inner">
    <div className="dashboard-hero"><p className="eyebrow">{fullName ? `Welcome back, ${fullName}` : "Welcome back"}</p><h1>Your Dashboard</h1></div>
    <div className="toast-stack">{notice && <Toast variant="success" message={notice} onDismiss={dismissNotice} />}<ToastQueue variant="error" message={status === 'error' ? 'Could not load your exercises.' : null} action={{ label: 'Retry', onClick: () => { setStatus('loading'); setAttempt(value => value + 1) } }} /></div>
    {status === 'loading' && <p role="status" className="loading-label"><span className="spinner" aria-hidden="true" />Loading your exercises…</p>}
    {status === 'ready' && (!playlist || playlist.exercises.length === 0) && <section className="dashboard-empty"><h2>Your workout playlist is empty</h2><p>Start an assessment to see workouts on your dashboard.</p><button className="assessment-button primary" onClick={onStart}>Start assessment</button></section>}
    {status === 'ready' && playlist && playlist.exercises.length > 0 && <section><h2>Your exercises</h2><ol ref={list} className="playlist">{playlist.exercises.map((name, index) => <li key={`${name}-${index}`}><span className="playlist-number">{String(index + 1).padStart(2, '0')}</span><strong>{name}</strong><button type="button" aria-label={`Play ${name}`}>▶</button></li>)}</ol>{playlist.precautions.length > 0 && <div className="playlist-precautions"><h2>Precautions</h2><ul>{playlist.precautions.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}</section>}
  </div></main>
}
