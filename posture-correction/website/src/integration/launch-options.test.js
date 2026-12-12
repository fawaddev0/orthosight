import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseLaunchOptions } from './launch-options.js'
import { EXERCISE_OPTIONS } from '../core/exercise-options.js'

test('validates exercise and embedded launch options', () => {
  assert.deepEqual(parseLaunchOptions('?exercise=crossover-arm-stretch&embedded=1'), { exercise: 'crossover-arm-stretch', embedded: true })
  for (const option of EXERCISE_OPTIONS) assert.equal(parseLaunchOptions(`?exercise=${option.id}`).exercise, option.id)
  assert.equal(parseLaunchOptions('').exercise, 'squat')
  assert.equal(parseLaunchOptions('?exercise=unknown&embedded=true').exercise, 'squat')
  assert.equal(parseLaunchOptions('?embedded=true').embedded, false)
})
