import test from 'node:test'
import assert from 'node:assert/strict'
import { EXERCISE_OPTIONS } from './exercise-options.js'
import { createExerciseTracker } from './exercise-tracker.js'
import { BodyTracker } from './body-tracking.js'

test('every visible exercise selects its corresponding merged tracker', () => {
  const expected = { 'scapula-setting': 'ScapulaSettingTracker', squat: 'ExerciseTracker', pushup: 'ExerciseTracker', pendulum: 'PendulumTracker',
    'sleeper-stretch': 'SleeperStretchTracker', 'crossover-arm-stretch': 'CrossoverTracker', 'passive-external-rotation': 'ExternalRotationTracker', 'elbow-flexion': 'ElbowFlexionTracker', 'elbow-extension': 'ElbowExtensionTracker' }
  assert.deepEqual(EXERCISE_OPTIONS.map(option => option.id).sort(), Object.keys(expected).sort())
  for (const option of EXERCISE_OPTIONS) {
    const tracker = createExerciseTracker(option.id, { arm: 'right', mode: 'side-to-side' })
    assert.equal(tracker.constructor.name, expected[option.id], option.id)
    assert.deepEqual(tracker.coach.reps, [])
  }
})

test('arm visibility follows the selected exercise when pendulum mode remains selected', () => {
  const p = Array.from({ length: 33 }, () => [0, 0, 0])
  for (const [i, x, y] of [[12, 500, 200], [14, 500, 320], [16, 550, 350], [24, 510, 500]]) p[i] = [x, y, .9]
  const options = { arm: 'right', mode: 'side-to-side' }
  assert.equal(new BodyTracker().update([p], 1000, 720, 100, 'elbow-flexion', options).ready, true)
  assert.equal(new BodyTracker().update([p], 1000, 720, 100, 'pendulum', options).ready, false)
  p[11] = [300, 200, .9]; p[23] = [310, 500, .9]
  for (const exercise of ['crossover-arm-stretch', 'passive-external-rotation']) {
    assert.equal(new BodyTracker().update([p], 1000, 720, 100, exercise, options).ready, true)
    const missing = p.map(point => [...point]); missing[23][2] = 0
    assert.equal(new BodyTracker().update([missing], 1000, 720, 100, exercise, options).ready, false)
  }
})

 test('scapula guide accepts one side without face or feet', () => {
  const p = Array.from({length:33}, () => [0,0,0])
  for (const [i,x,y] of [[11,200,400],[23,500,410],[13,320,400],[15,460,400]]) p[i]=[x,y,.9]
  const state = new BodyTracker().update([p],800,800,100,'scapula-setting')
  assert.equal(state.ready,true)
  assert.doesNotMatch(state.message,/head|feet/)
 })
