import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Assessment } from './App'

vi.mock('./features/assessment/useAssessment', () => ({
  useAssessment: () => ({
    step: {node: {id:'4860',type:'diagnosis',title:'SLAP',clinicalName:'Conservative Home Program - SLAP',primaryDiagnosis:'Shoulder',differentials:[],confidenceScore:75}},
    history: [], busy: false, hydrating: false, error: null, saveError: null, saved: null, storageError: false,
    draft: {profile:{}, flags:[]}, plan: {exercises:['Crossover Arm Stretch'],precautions:[],instructions:[]},
    back: vi.fn(), setDraft: vi.fn(), advance: vi.fn(), loadPlan: vi.fn(), retry: vi.fn(), retrySave: vi.fn(), start: vi.fn(), recoverStorage: vi.fn(),
  }),
}))

afterEach(() => vi.unstubAllGlobals())

test('play fetches the video and replaces the assessment with the player', async () => {
  const fetchMock = vi.fn(async () => ({ok: true, json: async () => ({url:'https://example.com/video.mp4'})}))
  vi.stubGlobal('fetch', fetchMock)
  const {container} = render(<Assessment userId="test-user" onSaved={() => {}} />)
  fireEvent.click(screen.getByRole('button', {name:'Play Crossover Arm Stretch'}))
  await waitFor(() => expect(container.querySelector('video')).toHaveAttribute('src', 'https://example.com/video.mp4'))
  expect(screen.getByRole('button', {name:'Back'})).toBeInTheDocument()
  expect(screen.getByRole('button', {name:'Continue'})).toBeInTheDocument()
  expect(screen.queryByText('Exercise recommendations')).not.toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/v1/web/exercises/crossover-arm-stretch/video'), expect.anything())
})
test('ready SLAP video opens the workout and keeps assessment intact on return', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ok: true, json: async () => ({url:'https://example.com/video.mp4'})})))
  render(<Assessment userId="test-user" onSaved={() => {}} />)
  fireEvent.click(screen.getByRole('button', {name:'Play Crossover Arm Stretch'}))
  await waitFor(() => expect(screen.getByRole('button', {name:'Continue'})).toBeEnabled())
  fireEvent.click(screen.getByRole('button', {name:'Continue'}))
  expect(await screen.findByRole('button', {name:'Start session'})).toBeInTheDocument()
  expect(screen.getByLabelText('Moving arm')).toHaveValue('left')
  expect(screen.queryByLabelText('Crossover Arm Stretch video')).not.toBeInTheDocument()
})
test('loading video cannot continue and a late response after Back is ignored', async () => {
  let resolveFetch: (value: {ok: boolean; json: () => Promise<{url: string}>}) => void = () => {}
  const fetchMock = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<{ok: boolean; json: () => Promise<{url: string}>}>(resolve => { resolveFetch = resolve }))
  vi.stubGlobal('fetch', fetchMock)
  const push = vi.spyOn(window.history, 'pushState')
  const {container} = render(<Assessment userId="test-user" onSaved={() => {}} />)
  fireEvent.click(screen.getByRole('button', {name:'Play Crossover Arm Stretch'}))
  expect(screen.getByRole('button', {name:'Continue'})).toBeDisabled()
  const assessment = { ...push.mock.calls[0]![0], presentation: 'assessment' }
  fireEvent(window, new PopStateEvent('popstate', {state: assessment}))
  expect(screen.queryByRole('button', {name:'Continue'})).not.toBeInTheDocument()
  const signal = fetchMock.mock.calls[0]?.[1]?.signal
  expect(signal?.aborted).toBe(true)
  resolveFetch({ok:true, json:async () => ({url:'https://example.com/late.mp4'})})
  await waitFor(() => expect(container.querySelector('video')).toBeNull())
  push.mockRestore()
})
