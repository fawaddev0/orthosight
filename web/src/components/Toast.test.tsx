import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Toast } from './Toast'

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
