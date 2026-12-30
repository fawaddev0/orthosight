import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
beforeEach(() => { window.history.replaceState(null, '', '/login'); mocks.reset(); vi.clearAllMocks(); vi.stubEnv('VITE_DEMO_EMAIL', 'demo@example.test'); vi.stubEnv('VITE_DEMO_PASSWORD', 'test-password') })

describe('public landing page', () => {
  test('keeps the page links in the menu and returns focus on Escape', async () => {
    window.history.replaceState(null, '', '/')
    render(<App />)
    const toggle = await screen.findByRole('button', { name: 'Menu' })
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Page navigation' })).not.toBeInTheDocument()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const links = screen.getByRole('navigation', { name: 'Page navigation' })
    expect(within(links).getAllByRole('link')).toHaveLength(4)
    expect(within(links).getByRole('link', { name: 'Body areas' })).toHaveFocus()
    fireEvent.keyDown(links, { key: 'Escape' })
    expect(toggle).toHaveFocus()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  test('displays the joint explorer and opens registration for the assessment', async () => {
    window.history.replaceState(null, '', '/')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Move better. Feel better.' })).toBeInTheDocument()
    const hero = within(screen.getByRole('region', { name: 'Move better. Feel better.' }))
    expect(hero.getByRole('link', { name: 'Scroll to explore' })).toHaveAttribute('href', '#body-areas')
    expect(hero.queryByText('Start assessment')).not.toBeInTheDocument()
    expect(hero.queryByText('Watch demo')).not.toBeInTheDocument()
    const mapTitle = screen.getByRole('heading', { name: 'What areas do we cover?' })
    expect(window.location.pathname).toBe('/')
    const map = within(screen.getByRole('region', { name: 'Body areas' }))
    expect(mapTitle).toBeInTheDocument()
    expect(map.getByRole('heading', { name: 'Shoulder' })).toBeInTheDocument()
    expect(map.queryByRole('button')).not.toBeInTheDocument()
    expect(map.getByRole('img')).toHaveAttribute('src', '/landing/body-4096.webp')
    const conditions = within(map.getByRole('list', { name: 'Shoulder conditions' }))
    expect(conditions.getAllByRole('listitem')).toHaveLength(5)
    expect(conditions.getByText('Adhesive capsulitis')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('link', { name: 'Start assessment' })[0])
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/signup')
  })

  test('connects the five steps after the body tour and keeps the demo in workout monitoring', async () => {
    window.history.replaceState(null, '', '/')
    render(<App />)
    const flow = await screen.findByRole('region', { name: 'How it works' })
    expect(flow.previousElementSibling).toContainElement(screen.getByRole('region', { name: 'Body areas' }))
    const items = within(flow).getAllByRole('listitem')
    const labels = ['Decision tree', 'Complete your assessment', 'Exercise recommendations', 'Workout monitoring', 'Your workout report']
    expect(items).toHaveLength(labels.length)
    items.forEach((item, index) => {
      expect(within(item).getByRole('heading', { level: 3, name: labels[index] })).toBeInTheDocument()
    })
    expect(within(items[3]).getByRole('button', { name: 'Watch demo' })).toHaveAttribute('aria-haspopup', 'dialog')
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '#' + flow.id)
  })

  test('restores the dashboard for returning users', async () => {
    window.history.replaceState(null, '', '/')
    mocks.setUser('user-1')
    render(<App />)
    expect(await screen.findByText('Your Dashboard')).toBeInTheDocument()
    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'))
  })
})

describe('authentication and playlist', () => {
  test('protects assessment, signs in a shared demo user, saves and reloads recommendations, then logs out', async () => {
    window.history.replaceState(null, '', '/')
    render(<App />)
    fireEvent.click(await screen.findByRole('link', { name: 'Get Started' }))
    fireEvent.click(await screen.findByRole('link', { name: 'Already have an account? Log in' }))
    expect(window.location.pathname).toBe('/login')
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
<<<<<<< Updated upstream
    expect(await screen.findByText('Palm-down wrist lift')).toBeInTheDocument()
=======
    expect(await screen.findByText('Arm stretch')).toBeInTheDocument()
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Test Patient' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.test' } })
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), { target: { value: 'password123' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(await screen.findByText(/Check your email/)).toBeInTheDocument()
    expect(mocks.auth.signUp).toHaveBeenCalledWith({ email: 'new@example.test', password: 'password123', options: { data: { full_name: 'Test Patient' } } })
=======
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Alex' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(await screen.findByText(/Check your email/)).toBeInTheDocument()
    expect(mocks.auth.signUp).toHaveBeenCalledWith({ email: 'new@example.test', password: 'password123', options: { data: { full_name: 'Alex' } } })
>>>>>>> Stashed changes
  })
})
