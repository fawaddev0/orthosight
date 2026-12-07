import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

vi.mock('./features/assessment/useAssessment', () => ({
  useAssessment: () => ({
    step: {node: {id:'4860',type:'diagnosis',title:'SLAP',primaryDiagnosis:'Shoulder',differentials:[],confidenceScore:75}},
    history: [], busy: false, hydrating: false, error: null, saveError: null, saved: null, storageError: false,
    draft: {profile:{}, flags:[]}, plan: {status:'ready',exercises:[{name:'Crossover Arm Stretch',sets:null,reps:null,source_section_id:'aaos'}]},
    back: vi.fn(), setDraft: vi.fn(), advance: vi.fn(), loadPlan: vi.fn(), retry: vi.fn(), retrySave: vi.fn(), start: vi.fn(), recoverStorage: vi.fn(),
  }),
}))

afterEach(() => vi.unstubAllGlobals())

test('play fetches the video and replaces the assessment with the player', async () => {
  const fetchMock = vi.fn(async () => ({ok: true, json: async () => ({url:'https://example.com/video.mp4'})}))
  vi.stubGlobal('fetch', fetchMock)
  const {container} = render(<App />)
  fireEvent.click(screen.getByRole('button', {name:'Play Crossover Arm Stretch'}))
  await waitFor(() => expect(container.querySelector('video')).toHaveAttribute('src', 'https://example.com/video.mp4'))
  expect(screen.getByRole('button', {name:'Back'})).toBeInTheDocument()
  expect(screen.getByRole('button', {name:'Continue'})).toBeInTheDocument()
  expect(screen.queryByText('Exercise recommendations')).not.toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/v1/web/exercises/crossover-arm-stretch/video'), expect.anything())
})
