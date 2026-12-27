import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Toast } from './Toast'
import { ToastQueue } from './ToastQueue'

afterEach(() => vi.useRealTimers())
test('dismisses after five seconds and resets the timer for a new message', () => {
  vi.useFakeTimers()
  const dismissed = vi.fn()
  const { rerender } = render(<Toast variant="info" message="First" onDismiss={dismissed} />)
  act(() => vi.advanceTimersByTime(4000))
  rerender(<Toast variant="info" message="Second" onDismiss={dismissed} />)
  act(() => vi.advanceTimersByTime(4000))
  expect(screen.getByText('Second')).toBeInTheDocument()
  act(() => vi.advanceTimersByTime(1250))
  expect(screen.queryByText('Second')).not.toBeInTheDocument()
  expect(dismissed).toHaveBeenCalledTimes(1)
})

test('translates a queued notification without adding a duplicate', () => {
  const { rerender } = render(<ToastQueue variant="error" message="Failed" translate={(value) => value} />)
  expect(screen.getAllByText('Failed')).toHaveLength(1)
  rerender(<ToastQueue variant="error" message="Failed" translate={(value) => value === 'Failed' ? 'ناکام' : value} />)
  expect(screen.getAllByText('ناکام')).toHaveLength(1)
  expect(screen.queryByText('Failed')).not.toBeInTheDocument()
})
