import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import App from './App'

const mocks = vi.hoisted(() => {
  let user: string | null = null
  let callback: ((event: string, session?: { user: { id: string } }) => void) | null = null
  let playlist: { exercises: string[]; precautions: string[] } | null = null
  return {
    reset() { user = null; callback = null; playlist = null },
    setUser(next: string) { user = next },
    switchUser(next: string) { user = next; callback?.("SIGNED_IN", { user: { id: next } }) },
    auth: {
      getUser: vi.fn(async () => ({ data: { user: user ? { id: user } : null }, error: null })),
      onAuthStateChange: vi.fn((handler: (event: string, session?: { user: { id: string } }) => void) => { callback = handler; return { data: { subscription: { unsubscribe: vi.fn() } } } }),
      signInWithPassword: vi.fn(async () => { user = 'user-1'; callback?.('SIGNED_IN', { user: { id: user } }); return { data: { session: {} }, error: null } }),
      signUp: vi.fn(async () => ({ data: { session: null }, error: null })),
      signOut: vi.fn(async () => { user = null; callback?.('SIGNED_OUT'); return { error: null } }),
    },
    load: vi.fn(async () => playlist),
    save: vi.fn(async (_id: string, value: { exercises: string[]; precautions: string[] }) => { playlist = value }),
  }
})
vi.mock('./features/auth/client', () => ({ supabase: { auth: mocks.auth } }))
vi.mock('./features/dashboard/playlist', () => ({ loadPlaylist: mocks.load, savePlaylist: mocks.save }))
vi.mock('./features/assessment/useAssessment', () => ({ useAssessment: () => ({
  step: { node: { id: 'E4810', type: 'diagnosis', title: 'Outer Elbow Tendon Strain (Tennis Elbow)', primaryDiagnosis: 'Build forearm strength gradually', clinicalName: 'Conservative Home Program - Lateral Elbow Tendinopathy', differentials: [], confidenceScore: 75 } },
  history: [], busy: false, hydrating: false, error: null, saveError: null, saved: null, storageError: false,
  draft: { profile: {}, flags: [], ratings: {} }, plan: { exercises: ['Palm-down wrist lift'], precautions: ['Move gently'], instructions: [] },
  back: vi.fn(), setDraft: vi.fn(), advance: vi.fn(), loadPlan: vi.fn(), retry: vi.fn(), retrySave: vi.fn(), start: vi.fn(), recoverStorage: vi.fn(),
}) }))
beforeEach(() => { window.history.replaceState(null, '', '/'); mocks.reset(); vi.clearAllMocks(); vi.stubEnv('VITE_DEMO_EMAIL', 'demo@example.test'); vi.stubEnv('VITE_DEMO_PASSWORD', 'test-password') })

describe('authentication and playlist', () => {
  test('protects assessment, signs in a shared demo user, saves and reloads recommendations, then logs out', async () => {
    render(<App />)
    expect(await screen.findByRole('button', { name: 'Continue with mock account' })).toBeInTheDocument()
    expect(screen.queryByText('Your Dashboard')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue with mock account' }))
    expect(await screen.findByText('Your Dashboard')).toBeInTheDocument()
    expect(mocks.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'demo@example.test', password: 'test-password' })
    expect(await screen.findByText(/Start an assessment to see workouts/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Start assessment' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save exercises' }))
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith('user-1', { exercises: ['Palm-down wrist lift'], precautions: ['Move gently'] }))
    expect(await screen.findByText('Palm-down wrist lift')).toBeInTheDocument()
    expect(screen.getByText('Move gently')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play Palm-down wrist lift' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })


  test('restores signed-in direct assessment URL', async () => {
    window.history.replaceState(null, '', '/assessment')
    mocks.setUser('user-1')
    render(<App />)
    expect(await screen.findByRole('button', { name: 'Save exercises' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/assessment')
  })
  test('does not show direct assessment to signed-out visitors', async () => {
    window.history.replaceState(null, '', '/assessment')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save exercises' })).not.toBeInTheDocument()
  })
  test('browser back from the first assessment screen returns to dashboard', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with mock account' }))
    await screen.findByText('Your Dashboard')
    fireEvent.click(screen.getByRole('link', { name: 'Start assessment' }))
    expect(screen.getByRole('button', { name: 'Save exercises' })).toBeInTheDocument()
    act(() => window.history.back())
    expect(await screen.findByText('Your Dashboard')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/dashboard')
  })
  test('switches accounts without leaving the prior assessment visible', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with mock account' }))
    await screen.findByText('Your Dashboard')
    fireEvent.click(screen.getByRole('link', { name: 'Start assessment' }))
    expect(screen.getByRole('button', { name: 'Save exercises' })).toBeInTheDocument()
    await act(async () => { mocks.switchUser('user-2') })
    expect(screen.queryByRole('button', { name: 'Save exercises' })).not.toBeInTheDocument()
    expect(await screen.findByText('Your Dashboard')).toBeInTheDocument()
    await waitFor(() => expect(mocks.load).toHaveBeenLastCalledWith('user-2'))
  })
  test('shows save errors and allows retry', async () => {
    mocks.save.mockRejectedValueOnce(new Error('offline'))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with mock account' }))
    await screen.findByText('Your Dashboard')
    fireEvent.click(screen.getByRole('link', { name: 'Start assessment' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save exercises' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save exercises')
    fireEvent.click(screen.getByRole('button', { name: 'Save exercises' }))
    expect(await screen.findByText('Your Dashboard')).toBeInTheDocument()
    expect(await screen.findByText('Palm-down wrist lift')).toBeInTheDocument()
    expect(mocks.save).toHaveBeenCalledTimes(2)
  })
  test('does not submit a second save while the first is pending', async () => {
    let complete: (() => void) | undefined
    mocks.save.mockImplementationOnce(() => new Promise<void>((resolve) => { complete = resolve }))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with mock account' }))
    await screen.findByText('Your Dashboard')
    fireEvent.click(screen.getByRole('link', { name: 'Start assessment' }))
    const save = screen.getByRole('button', { name: 'Save exercises' })
    fireEvent.click(save)
    expect(save).toBeDisabled()
    fireEvent.click(save)
    expect(mocks.save).toHaveBeenCalledTimes(1)
    await act(async () => { complete?.() })
  })
  test('signup with email confirmation requests confirmation before login', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('link', { name: 'New to OrthoSight? Sign up' }))
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Test Patient' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.test' } })
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), { target: { value: 'password123' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(await screen.findByText(/Check your email/)).toBeInTheDocument()
    expect(mocks.auth.signUp).toHaveBeenCalledWith({ email: 'new@example.test', password: 'password123', options: { data: { full_name: 'Test Patient' } } })
  })
})

test('keeps the selected Urdu language through sign in and navigation without extra requests', async () => {
  render(<App />)
  await screen.findByRole('button', { name: 'Continue with mock account' })
  const authCalls = mocks.auth.getUser.mock.calls.length
  fireEvent.click(screen.getByRole('button', { name: 'اردو' }))
  expect(screen.getByRole('heading', { name: 'واپس خوش آمدید' })).toBeInTheDocument()
  expect(mocks.auth.getUser).toHaveBeenCalledTimes(authCalls)
  fireEvent.click(screen.getByRole('button', { name: 'نمونہ اکاؤنٹ کے ساتھ جاری رکھیں' }))
  expect(await screen.findByRole('heading', { name: 'آپ کا ڈیش بورڈ' })).toBeInTheDocument()
  await waitFor(() => expect(mocks.load).toHaveBeenCalled())
  const loads = mocks.load.mock.calls.length
  fireEvent.click(screen.getByRole('button', { name: 'English' }))
  fireEvent.click(screen.getByRole('button', { name: 'اردو' }))
  expect(mocks.load).toHaveBeenCalledTimes(loads)
  fireEvent.click(screen.getByRole('link', { name: 'جانچ شروع کریں' }))
  expect(await screen.findByRole('heading', { name: 'کہنی کی بیرونی رگ کا کھنچاؤ' })).toBeInTheDocument()
  expect(screen.getByText('Palm-down wrist lift')).toBeInTheDocument()
  expect(screen.getByText('Move gently')).toBeInTheDocument()
})
