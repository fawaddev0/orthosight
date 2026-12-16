import { useState, type FormEvent } from 'react'
import { supabase } from './client'
import { Toast } from '../../components/Toast'
import { ToastQueue } from '../../components/ToastQueue'

export function AuthScreen({ signup, onNavigate }: { signup: boolean; onNavigate: (path: '/login' | '/signup') => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState<'form' | 'demo' | null>(null)
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const demoEmail = import.meta.env.VITE_DEMO_EMAIL as string | undefined
  const demoPassword = import.meta.env.VITE_DEMO_PASSWORD as string | undefined
  async function authenticate(nextEmail: string, nextPassword: string, register: boolean, action: 'form' | 'demo' = 'form') {
    if (!supabase || busy) return
    if (register && (!name.trim() || nextPassword !== confirmation)) {
      setSuccess(false); setMessage(!name.trim() ? 'Enter your full name.' : 'Passwords do not match.'); return
    }
    setBusy(action); setMessage(''); setSuccess(false)
    try {
      const result = register ? await supabase.auth.signUp({ email: nextEmail, password: nextPassword, options: { data: { full_name: name.trim() } } }) : await supabase.auth.signInWithPassword({ email: nextEmail, password: nextPassword })
      if (result.error) throw result.error
      if (register && !result.data.session) { setSuccess(true); setMessage('Check your email to confirm your account, then log in.') }
    } catch { setMessage('Could not sign in. Please try again.') }
    finally { setBusy(null) }
  }
  function submit(event: FormEvent) { event.preventDefault(); void authenticate(email, password, signup) }
  return <main className="auth-page"><section className="auth-card"><h1>{signup ? 'Create your account' : 'Welcome back'}</h1><p>Sign in to continue your assessment and workouts.</p>
    <div className="toast-stack">{!supabase && <Toast variant="error" message="Supabase is not configured. Check your environment settings." />}<ToastQueue variant={success ? 'success' : 'error'} message={message || null} onDismiss={() => setMessage('')} /></div>
    <form onSubmit={submit}>
      {signup && <label>Full name<input type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required /></label>}
      <label>Email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      <label>Password<input type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} /></label>
      {signup && <label>Confirm password<input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required minLength={6} /></label>}
      <button className="assessment-button primary" type="submit" disabled={!!busy || !supabase} aria-busy={busy === 'form' || undefined}>{busy === 'form' ? <><span className="spinner" aria-hidden="true" /><span className="sr-only">{signup ? 'Sign up' : 'Log in'}</span></> : signup ? 'Sign up' : 'Log in'}</button>
    </form>
    {!signup && demoEmail && demoPassword && <button className="demo-button" type="button" disabled={!!busy || !supabase} aria-busy={busy === 'demo' || undefined} onClick={() => void authenticate(demoEmail, demoPassword, false, 'demo')}>{busy === 'demo' ? <><span className="spinner" aria-hidden="true" /><span className="sr-only">Continue with mock account</span></> : 'Continue with mock account'}</button>}
    <a className="auth-toggle" href={signup ? "/login" : "/signup"} onClick={(event) => { event.preventDefault(); setMessage(''); setSuccess(false); onNavigate(signup ? "/login" : "/signup") }}>{signup ? 'Already have an account? Log in' : 'New to OrthoSight? Sign up'}</a>
  </section></main>
}
