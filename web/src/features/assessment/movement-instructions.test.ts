import { expect, test } from 'vitest'
import { formatMovementInstructions } from './movement-instructions'

test('puts numbered movement steps on separate lines', () => {
  expect(formatMovementInstructions('1. Raise your arm. 2. Lower it slowly.')).toBe('1. Raise your arm.\n2. Lower it slowly.')
})

test('preserves ordinary text and decimal measurements', () => {
  expect(formatMovementInstructions('Hold for 1.5 seconds.')).toBe('Hold for 1.5 seconds.')
})
