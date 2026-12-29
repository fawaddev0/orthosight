import { test } from 'vitest'
import assert from 'node:assert/strict'
import { CrossoverTracker } from './crossover-tracker.js'

function body(arm = 'left', cross = true) {
  const p = Array.from({ length: 33 }, () => [0, 0, 0])
  p[11] = [300, 200, 1]; p[12] = [500, 200, 1]; p[23] = [310, 500, 1]; p[24] = [490, 500, 1]
  const i = arm === 'left' ? 13 : 14, sh = p[arm === 'left' ? 11 : 12], d = arm === 'left' ? 1 : -1
  p[i] = [sh[0] + d * (cross ? 100 : 0), cross ? 210 : 350, 1]
  p[i + 2] = [p[i][0] + d * 60, p[i][1] + 30, 1]
  return p
}
function feed(t, a, b, cross = true, arm = 'left') {
  for (let i = a; i < b; i++) t.update([body(arm, cross)], 800, 800, i / 10)
}
test('both arms require observed hold, release, and full rest', () => {
  for (const arm of ['left', 'right']) {
    const t = new CrossoverTracker({ arm })
    feed(t, 0, 100, true, arm)
    assert.equal(t.coach.reps.length, 0, 'hold must not finish early')
    feed(t, 100, 103, true, arm)
    assert.equal(t.coach.reps.length, 1)
    feed(t, 103, 123, true, arm)
    assert.equal(t.coach.reps.length, 1, 'locked hold must not repeat')
    feed(t, 123, 218, false, arm)
    feed(t, 218, 223, true, arm)
    assert.equal(t.coach.reps.length, 1, 'reentry before full rest must not unlock')
    feed(t, 223, 318, false, arm)
    assert.equal(t.locked, true, 'rest must remain locked before ten observed seconds')
    feed(t, 318, 328, false, arm)
    assert.equal(t.locked, false, 'rest must unlock after ten observed seconds')
    feed(t, 328, 428, true, arm)
    assert.equal(t.coach.reps.length, 1, 'second hold must not finish early')
    feed(t, 428, 435, true, arm)
    assert.equal(t.coach.reps.length, 2)
  }
})
test('wrong pose, long loss and multiple people do not complete a hold', () => {
  for (const missing of [[], [body(), body()]]) {
    const t = new CrossoverTracker()
    feed(t, 0, 120, false)
    assert.equal(t.coach.reps.length, 0, 'wrong pose must not start a hold')
    feed(t, 120, 180)
    for (let i = 180; i < 200; i++) t.update(missing, 800, 800, i / 10)
    feed(t, 200, 285)
    assert.equal(t.coach.reps.length, 0, 'lost hold progress must not count')
    feed(t, 285, 305)
    assert.equal(t.coach.reps.length, 1)
  }
})
test('short missing interval does not count as observed time', () => {
  const t = new CrossoverTracker()
  feed(t, 0, 50)
  for (let i = 50; i < 55; i++) t.update([], 800, 800, i / 10)
  feed(t, 55, 104)
  assert.equal(t.coach.reps.length, 0, 'missing interval must not count')
  feed(t, 104, 110)
  assert.equal(t.coach.reps.length, 1)
})
