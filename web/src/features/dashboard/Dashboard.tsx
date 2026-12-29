import { playlistCopy } from './playlist-copy'
import { useLocale } from '../../locale'
import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Toast } from '../../components/Toast'
import { ToastQueue } from '../../components/ToastQueue'
import { loadPlaylist, type Playlist } from './playlist'

export function Dashboard({ userId, fullName, notice, dismissNotice, onStart }: { userId: string; fullName: string; notice: string; dismissNotice: () => void; onStart: () => void }) {
  const { locale } = useLocale()
  const ur = locale === 'ur'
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
  return <main className="dashboard" lang={locale} dir={ur ? "rtl" : "ltr"}><div className="dashboard-inner">
    <div className="dashboard-hero"><p className="eyebrow">{fullName ? (ur ? `واپس خوش آمدید، ${fullName}` : `Welcome back, ${fullName}`) : (ur ? "واپس خوش آمدید" : "Welcome back")}</p><h1>{ur ? 'آپ کا ڈیش بورڈ' : 'Your Dashboard'}</h1></div>
    <div className="toast-stack">{notice && <Toast variant="success" message={ur && notice === 'Exercises saved to your dashboard.' ? 'ورزشیں آپ کے ڈیش بورڈ پر محفوظ ہو گئی ہیں۔' : notice} onDismiss={dismissNotice} />}<ToastQueue variant="error" message={status === 'error' ? 'Could not load your exercises.' : null} translate={(value) => ur && value === 'Could not load your exercises.' ? 'آپ کی ورزشیں لوڈ نہیں ہو سکیں۔' : ur && value === 'Retry' ? 'دوبارہ کوشش کریں' : value} action={{ label: 'Retry', onClick: () => { setStatus('loading'); setAttempt(value => value + 1) } }} /></div>
    {status === 'loading' && <p role="status" className="loading-label"><span className="spinner" aria-hidden="true" />{ur ? 'آپ کی ورزشیں لوڈ ہو رہی ہیں…' : 'Loading your exercises…'}</p>}
    {status === 'ready' && (!playlist || playlist.exercises.length === 0) && <section className="dashboard-empty"><h2>{ur ? 'آپ کی ورزشوں کی فہرست خالی ہے' : 'Your workout playlist is empty'}</h2><p>{ur ? 'اپنے ڈیش بورڈ پر ورزشیں دیکھنے کے لیے جانچ شروع کریں۔' : 'Start an assessment to see workouts on your dashboard.'}</p><button className="assessment-button primary" onClick={onStart}>{ur ? 'جانچ شروع کریں' : 'Start assessment'}</button></section>}
    {status === 'ready' && playlist && playlist.exercises.length > 0 && <section>
      <h2>{ur ? 'آپ کی ورزشیں' : 'Your exercises'}</h2>
      {ur && [...playlist.exercises, ...playlist.precautions].some(item => playlistCopy(item, ur).lang === 'en') &&
        <p>کچھ ورزشیں یا احتیاطی ہدایات ابھی صرف انگریزی میں دستیاب ہیں۔</p>}
      <ol ref={list} className="playlist">
        {playlist.exercises.map((name, index) => {
          const item = playlistCopy(name, ur)
          return <li key={`${name}-${index}`}>
            <span className="playlist-number">{String(index + 1).padStart(2, '0')}</span>
            <strong id={`exercise-${index}`} lang={item.lang} dir={item.dir}>{item.text}</strong>
            <button type="button" aria-labelledby={`play-${index} exercise-${index}`}>
              <span aria-hidden="true">▶</span>
              <span className="sr-only" id={`play-${index}`}>{ur ? 'چلائیں' : 'Play'}</span>
            </button>
          </li>
        })}
      </ol>
      {playlist.precautions.length > 0 && <div className="playlist-precautions">
        <h2>{ur ? 'احتیاطی ہدایات' : 'Precautions'}</h2>
        <ul>{playlist.precautions.map((text, index) => {
          const item = playlistCopy(text, ur)
          return <li key={index} lang={item.lang} dir={item.dir}>{item.text}</li>
        })}</ul>
      </div>}
    </section>}
  </div></main>
}
