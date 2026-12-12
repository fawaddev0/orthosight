import test from 'node:test'
import assert from 'node:assert/strict'
import { angle, penalty, median, Smoother, ViewDetector } from './geometry.js'
import { SquatCoach, PushupCoach } from './coaches.js'

test('angle measures a right angle and handles floating point noise', () => {
  assert.ok(Math.abs(angle([1, 0], [0, 0], [0, 1]) - 90) < 0.001)
})
test('median works for odd, even, and empty samples', () => {
  assert.equal(median([8, 1, 3]), 3)
  assert.equal(median([1, 4, 2, 3]), 2.5)
  assert.equal(median([]), 0)
})
test('penalties scale and clamp in both directions', () => {
  assert.equal(penalty(102.5, [20, 90, 115]), 10)
  assert.equal(penalty(80, [20, 90, 115]), 0)
  assert.ok(Math.abs(penalty(0.7, [20, 0.9, 0.65], true) - 16) < 1e-9)
})
test('landmark smoother follows the configured exponential average', () => {
  const s = new Smoother(0.5)
  s.update([[0, 0, 1]])
  assert.deepEqual(s.update([[10, 4, 0.5]]), [[5, 2, 0.5]])
  s.reset()
  assert.deepEqual(s.update([[10, 4, 1]]), [[10, 4, 1]])
})
test('squat view detector recognizes a frontal shoulder profile', () => {
  const pts=Array.from({length:33},()=>[0,0,1])
  pts[11]=[.4,.1,1]; pts[12]=[.6,.1,1]; pts[23]=[.45,.3,1]; pts[24]=[.55,.3,1]
  assert.equal(new ViewDetector().update(pts), 'front')
})
test('squat state machine uses hysteresis and scores one completed rep', () => {
  const c = new SquatCoach(30)
  const samples = [[175,.50],[155,.48],[120,.40],[95,.34],[85,.32],[110,.36],[165,.49]]
  for (const [i, [a,gap]] of samples.entries()) c.update(a, i * 10, 'side', { lean: 10, heel: 0, hipGap:gap })
  assert.equal(c.reps.length, 1)
  assert.equal(c.reps[0].valid, true)
  assert.equal(c.reps[0].rep, 1)
  assert.ok(c.reps[0].measured.hip_drop >= .15)
  assert.equal(c.stage, 'UP')
})
test('knee flexion without hip descent is rejected as a squat rep', () => {
  const c = new SquatCoach(30)
  for (const [i, a] of [175,155,120,95,85,110,165].entries())
    c.update(a, i * 10, 'side', { lean:10, heel:0, hipGap:.5 })
  assert.equal(c.reps.length, 1)
  assert.equal(c.reps[0].valid, false)
  assert.equal(c.reps[0].main_fault, 'depth')
  assert.equal(c.reps[0].measured.hip_drop, 0)
})
test('knee bend and hip descent at separate times do not combine into a rep', () => {
  const c = new SquatCoach(30)
  const samples = [[175,.50],[150,.50],[120,.50],[95,.50],[120,.38],[145,.34],[165,.49]]
  samples.forEach(([knee,hipGap],i)=>c.update(knee,i*10,'side',{hipGap,lean:10,heel:0}))
  assert.equal(c.reps.length,1)
  assert.equal(c.reps[0].valid,false)
  assert.equal(c.reps[0].measured.hip_drop_at_depth,0)
})
test('shallow squat excursion is recorded as a rejected attempt', () => {
  const c = new SquatCoach(30)
  c.update(170, 0, 'side', { hipGap:.5 }); c.update(125, 10, 'side', { hipGap:.43 }); c.update(150, 20, 'side', { hipGap:.4 }); c.update(170, 30, 'side', { hipGap:.49 })
  assert.equal(c.reps.length, 1)
  assert.equal(c.reps[0].valid, false)
})
test('push-up state machine counts a valid deep rep and abandons partial reps', () => {
  const c = new PushupCoach(30)
  c.update(175, 0, 10, 0); c.update(130, 0, 10, 10); c.update(90, 0, 10, 20); c.update(150, 0, 10, 40)
  assert.equal(c.reps.length, 1)
  assert.equal(c.reps[0].valid, true)
  c.update(130, 0, 10, 50); c.abandon()
  assert.equal(c.reps.length, 1)
  assert.equal(c.stage, 'UP')
})
test('push-up persistent sag is flagged and invalidates the rep', () => {
  const c = new PushupCoach(30)
  c.update(175, 0.12, 10, 0)
  for (let i=1;i<8;i++) c.update(130, 0.12, 10, i*5)
  c.update(90, 0.12, 10, 40); c.update(150, 0.12, 10, 60)
  assert.equal(c.reps.length, 1)
  assert.equal(c.reps[0].valid, false)
  assert.equal(c.reps[0].main_fault, 'sag')
  assert.equal(c.reps[0].live_faults[0].fault, 'sag')
})
