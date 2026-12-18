import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Movement } from './Movement'

test.each([
  'Overhead Lift Check (Alone vs. Helped)',
  'Outward Turn Check (Stick at Your Side)',
  'Cross-Body Hug & Top-Bump Press',
  'Quick Outward Turn Check',
])('renders current shoulder movement %s', (description) => {
  render(<Movement alt={description} />)
  expect(screen.getByRole('img', { name: description })).toBeTruthy()
})

test.each([
  ['Overhead Lift Check (Alone vs. Helped)', 'assisted-overhead-check.jpg'],
  ['Cross-Body Hug & Top-Bump Press', 'cross-body-top-bump-check.jpg'],
])('uses the complete illustration for %s', (description, filename) => {
  render(<Movement alt={description} />)
  expect(screen.getByRole('img', { name: description }).getAttribute('src')).toContain(filename)
})
