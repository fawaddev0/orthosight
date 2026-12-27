import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { WorkoutScreen } from './WorkoutScreen'
import type { PostureSpeech } from './core/posture-speech'

vi.mock('@mediapipe/tasks-vision', () => ({ FilesetResolver: { forVisionTasks: vi.fn() }, PoseLandmarker: { createFromOptions: vi.fn(), POSE_CONNECTIONS: [] } }))
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks() })

test('shows crossover coaching inside the application with arm choice and an explicit camera start', () => {
  const back = vi.fn()
  const getUserMedia = vi.fn()
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  const { container } = render(<WorkoutScreen onBack={back} />)
  expect(screen.getByRole('heading', { name: 'Crossover Arm Stretch' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /start session/i })).toBeInTheDocument()
  expect(screen.getByLabelText('Voice feedback')).not.toBeChecked()
  fireEvent.click(screen.getByLabelText('Voice feedback'))
  expect(screen.getByLabelText('Voice feedback')).toBeChecked()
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

test('stops a camera stream that arrives after leaving during startup', async () => {
  const stop = vi.fn()
  let resolveStream: (stream: MediaStream) => void = () => {}
  const pendingStream = new Promise<MediaStream>(resolve => { resolveStream = resolve })
  const getUserMedia = vi.fn().mockReturnValue(pendingStream)
  vi.stubGlobal('navigator', { mediaDevices: { enumerateDevices: vi.fn().mockResolvedValue([]), getUserMedia } })
  const { unmount } = render(<WorkoutScreen onBack={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
  await waitFor(() => expect(getUserMedia).toHaveBeenCalledOnce())
  unmount()
  resolveStream({ getTracks: () => [{ stop }] } as unknown as MediaStream)
  await waitFor(() => expect(stop).toHaveBeenCalledOnce())
})

test('stops the camera and allows retry when the pose model fails', async () => {
  const stop = vi.fn()
  vi.stubGlobal('navigator', { mediaDevices: { enumerateDevices: vi.fn().mockResolvedValue([]), getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] }) } })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  const { FilesetResolver } = await import('@mediapipe/tasks-vision')
  vi.mocked(FilesetResolver.forVisionTasks).mockRejectedValueOnce(new Error('Model unavailable'))
  render(<WorkoutScreen onBack={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Model unavailable')
  expect(stop).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'Start session' })).toBeEnabled()
})

test('closes a pose model that finishes loading after leaving', async () => {
  const stop = vi.fn(), close = vi.fn()
  vi.stubGlobal('navigator', { mediaDevices: { enumerateDevices: vi.fn().mockResolvedValue([]), getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] }) } })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  type Landmarker = Awaited<ReturnType<typeof PoseLandmarker.createFromOptions>>
  let resolveModel: (model: Landmarker) => void = () => {}
  vi.mocked(FilesetResolver.forVisionTasks).mockResolvedValue({} as Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>)
  vi.mocked(PoseLandmarker.createFromOptions).mockReturnValueOnce(new Promise(resolve => { resolveModel = resolve }))
  const { unmount } = render(<WorkoutScreen onBack={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
  await waitFor(() => expect(PoseLandmarker.createFromOptions).toHaveBeenCalled())
  unmount()
  resolveModel({ close } as unknown as Landmarker)
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(stop).toHaveBeenCalledOnce()
})

test.each(['Reset', 'Finish set'])('stops speech when the user chooses %s and on unmount', async (action) => {
  const postureSpeech = await import('./core/posture-speech')
  const speech = { reset: vi.fn(), setEnabled: vi.fn(), update: vi.fn() }
  vi.spyOn(postureSpeech, 'createPostureSpeech').mockReturnValue(speech as unknown as PostureSpeech)
  const stop = vi.fn(), close = vi.fn()
  vi.stubGlobal('navigator', { mediaDevices: { enumerateDevices: vi.fn().mockResolvedValue([]), getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] }) } })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  vi.mocked(FilesetResolver.forVisionTasks).mockResolvedValue({} as Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>)
  vi.mocked(PoseLandmarker.createFromOptions).mockResolvedValue({ close } as unknown as Awaited<ReturnType<typeof PoseLandmarker.createFromOptions>>)
  const { unmount } = render(<WorkoutScreen onBack={() => {}} />)
  fireEvent.click(screen.getByLabelText('Voice feedback'))
  expect(speech.setEnabled).toHaveBeenCalledWith(true)
  fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
  fireEvent.click(await screen.findByRole('button', { name: action }))
  expect(speech.reset).toHaveBeenCalledTimes(1)
  unmount()
  expect(speech.reset).toHaveBeenCalledTimes(2)
})
