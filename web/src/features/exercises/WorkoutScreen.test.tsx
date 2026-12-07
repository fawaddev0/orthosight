import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { WorkoutScreen } from './WorkoutScreen'

vi.mock('@mediapipe/tasks-vision', () => ({ FilesetResolver: { forVisionTasks: vi.fn() }, PoseLandmarker: { createFromOptions: vi.fn(), POSE_CONNECTIONS: [] } }))
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

test('shows crossover coaching inside the application with arm choice and an explicit camera start', () => {
  const back = vi.fn()
  const getUserMedia = vi.fn()
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  const { container } = render(<WorkoutScreen onBack={back} />)
  expect(screen.getByRole('heading', { name: 'Crossover Arm Stretch' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /start session/i })).toBeInTheDocument()
  expect(screen.getByLabelText('Moving arm')).toHaveValue('left')
  fireEvent.change(screen.getByLabelText('Moving arm'), { target: { value: 'right' } })
  expect(screen.getByLabelText('Moving arm')).toHaveValue('right')
  expect(screen.getByText('Coach’s note')).toBeInTheDocument()
  expect(container.querySelector('iframe')).toBeNull()
  expect(getUserMedia).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Back to video' }))
  expect(back).toHaveBeenCalledOnce()
})

test('shows a useful message when camera access is denied', async () => {
  vi.stubGlobal('navigator', { mediaDevices: { enumerateDevices: vi.fn().mockResolvedValue([]), getUserMedia: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')) } })
  render(<WorkoutScreen onBack={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: /start session/i }))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Allow camera access'))
})

test('releases camera and pose model when leaving an active workout', async () => {
  const stop = vi.fn(), close = vi.fn()
  const stream = { getTracks: () => [{ stop }] }
  vi.stubGlobal('navigator', { mediaDevices: { enumerateDevices: vi.fn().mockResolvedValue([]), getUserMedia: vi.fn().mockResolvedValue(stream) } })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  vi.mocked(FilesetResolver.forVisionTasks).mockResolvedValue({} as Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>)
  vi.mocked(PoseLandmarker.createFromOptions).mockResolvedValue({ close } as unknown as Awaited<ReturnType<typeof PoseLandmarker.createFromOptions>>)
  const { unmount } = render(<WorkoutScreen onBack={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
  await screen.findByRole('button', { name: 'Finish set' })
  unmount()
  expect(stop).toHaveBeenCalledOnce()
  expect(close).toHaveBeenCalledOnce()
})
