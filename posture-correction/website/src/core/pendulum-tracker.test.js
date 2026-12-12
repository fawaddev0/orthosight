import test from 'node:test'
import assert from 'node:assert/strict'
import { PendulumTracker } from './pendulum-tracker.js'
import { createExerciseTracker } from './exercise-tracker.js'

const W = 1000, H = 720
function pose(swing = 0, { arm = 'left', mode = 'forward-backward', shift = 0, bend = 0, scale = 1 } = {}) {
  const p = Array.from({ length: 33 }, () => [0, 0, 0]), offset = arm === 'left' ? 0 : 1
  const sh = [450 + shift, 220], rad = swing * Math.PI / 180
  p[11 + offset] = [...sh, .95]
  p[13 + offset] = [sh[0] + 100 * Math.sin(rad), sh[1] + 100 * Math.cos(rad), .95]
  p[15 + offset] = [p[13 + offset][0] + 100 * Math.sin(rad + bend), p[13 + offset][1] + 100 * Math.cos(rad + bend), .95]
  p[23 + offset] = [650 + shift, 250, .95]
  if (mode === 'side-to-side') {
    p[12 - offset] = [600 + shift, 220, .95]
    p[24 - offset] = [800 + shift, 250, .95]
  }
  return p.map(([x, y, v]) => [500 + (x - 500) * scale, 360 + (y - 360) * scale, v])
}
function harness(options = {}) {
  const tracker = createExerciseTracker('pendulum', options)
  let time = 0, last
  const feed = (swing, extras = {}, dt = .05) => last = tracker.update([pose(swing, { ...options, ...extras })], W, H, time += dt)
  const hold = (n = 20) => { for (let i = 0; i < n; i++) feed(0) }
  const wave = (cycles = 3, amplitude = 12, extras = {}) => {
    for (let i = 1; i <= cycles * 40 + 8; i++) feed(amplitude * Math.sin(i / 40 * 2 * Math.PI), extras)
  }
  return { tracker, feed, hold, wave, last: () => last, pause: (seconds, bodies = []) => {
    for (let i = 0; i < seconds / .05; i++) last = tracker.update(bodies, W, H, time += .05)
  } }
}

test('both modes and both selected arms count full continuous cycles once', () => {
  for (const arm of ['left', 'right']) for (const mode of ['forward-backward', 'side-to-side']) {
    const h = harness({ arm, mode }); h.hold(); h.wave()
    assert.equal(h.tracker.coach.reps.length, 3, JSON.stringify(h.last()))
    assert.ok(h.tracker.coach.reps.every(r => r.arm === arm && r.mode === mode && r.score >= 85))
    assert.deepEqual(h.tracker.coach.reps.map(r => r.rep), [1, 2, 3])
  }
})
test('small deliberate swings count without rewarding large swings', () => {
  const h = harness(); h.hold(); h.wave(2, 6)
  assert.equal(h.tracker.coach.reps.length, 2)
  assert.equal(h.tracker.coach.reps[0].score, 100)
})
test('jitter, half cycles, stillness and standing arm raises do not count', () => {
  const h = harness(); h.hold(); h.wave(3, 2)
  assert.equal(h.tracker.coach.reps.length, 0)
  for (let i = 0; i < 60; i++) h.feed(12 * Math.sin(i / 60 * Math.PI))
  assert.equal(h.tracker.coach.reps.length, 0)
  h.feed(90)
  assert.equal(h.tracker.reference, null)
  assert.equal(h.tracker.coach.reps.length, 0)
})
test('standing swings and elbow-only movement do not count', () => {
  const standing = new PendulumTracker(), elbowOnly = new PendulumTracker()
  for (let i = 0; i < 160; i++) {
    const swing = i < 20 ? 0 : 12 * Math.sin((i - 20) / 40 * 2 * Math.PI)
    const p = pose(swing); p[23] = [450, 420, .95]
    standing.update([p], W, H, i * .05)
    elbowOnly.update([pose(0, { bend: swing * Math.PI / 180 })], W, H, i * .05)
  }
  assert.equal(standing.coach.reps.length, 0)
  assert.equal(elbowOnly.coach.reps.length, 0)
})
test('small and distant subjects use body-relative thresholds', () => {
  for (const scale of [.5, .75, 1.2]) {
    const h = harness({ scale }); h.hold(); h.wave(2)
    assert.equal(h.tracker.coach.reps.length, 2)
  }
})
test('a timeout abandons an old half swing and a fresh cycle can count', () => {
  const h = harness(); h.hold()
  for (let i = 0; i < 270; i++) h.feed(12)
  assert.equal(h.tracker.coach.reps.length, 0)
  h.wave(2)
  assert.ok(h.tracker.coach.reps.length >= 1)
})
test('changing an arm or mode creates an independent empty set', () => {
  const h = harness(); h.hold(); h.wave(1)
  for (const options of [{ arm: 'right' }, { mode: 'side-to-side' }]) {
    const tracker = createExerciseTracker('pendulum', options)
    assert.equal(tracker.coach.reps.length, 0)
    assert.equal(tracker.reference, null)
  }
})
test('only the selected arm is used; missing wrist and a second person pause tracking', () => {
  const h = harness({ arm: 'right' }); h.hold(); h.wave(1)
  const count = h.tracker.coach.reps.length
  h.pause(1, [pose(0)]) // only the opposite arm is visible
  assert.equal(h.tracker.reference, null)
  h.hold(); h.wave(1)
  assert.equal(h.tracker.coach.reps.length, count + 1)
  h.pause(.05, [pose(), pose()])
  assert.equal(h.tracker.reference, null)
})
test('long visibility loss discards unfinished movement; short loss can recover', () => {
  for (const seconds of [.15, 1]) {
    const h = harness(); h.hold()
    for (let i = 1; i <= 20; i++) h.feed(12 * Math.sin(i / 40 * 2 * Math.PI))
    h.pause(seconds)
    for (let i = 21; i <= 44; i++) h.feed(12 * Math.sin(i / 40 * 2 * Math.PI))
    assert.equal(h.tracker.coach.reps.length, seconds < .8 ? 1 : 0)
  }
})
test('walking across the frame cannot create swings from a stationary arm', () => {
  const h = harness(); h.hold()
  for (let i = 0; i < 120; i++) h.feed(0, { shift: i * 2 })
  assert.equal(h.tracker.coach.reps.length, 0)
})
test('poor torso stability is rejected without consuming rep numbers', () => {
  const h = harness(); h.hold()
  h.wave(2, 12, { shift: 85, bend: .2 })
  assert.equal(h.tracker.coach.reps.length, 0)
  assert.match(h.last().cue, /Not counted/)
  h.tracker.resetTracking(); h.hold(); h.wave(1)
  assert.equal(h.tracker.coach.reps[0].rep, 1)
})
test('requires mode-specific view and rejects unsupported circular mode', () => {
  assert.throws(() => new PendulumTracker({ mode: 'circular' }), /Unsupported/)
  assert.throws(() => new PendulumTracker({ arm: 'auto' }), /Unsupported/)
  const t = new PendulumTracker()
  for (let i = 0; i < 30; i++) t.update([pose(0, { mode: 'side-to-side' })], W, H, i * .05)
  // Width ratio is just below the side-view cutoff for this fixture; widen it.
  const p = pose(0, { mode: 'side-to-side' }); p[12][0] += 100
  assert.match(t.update([p], W, H, 2).cue, /side view/)
})
test('repeated timestamps and long frame gaps cannot finish old cycles', () => {
  const h = harness(); h.hold(); h.feed(12)
  h.feed(-12, {}, 2)
  assert.equal(h.tracker.pending, null)
  assert.equal(h.tracker.coach.reps.length, 0)
})
test('different inference rates and reversed image direction preserve cycle counts', () => {
  for (const fps of [5, 10, 30]) for (const reflected of [false, true]) {
    const tracker = new PendulumTracker()
    for (let i = 0; i <= Math.ceil(7.4 * fps); i++) {
      const time = i / fps, swing = time <= 1 ? 0 : 12 * Math.sin((time - 1) * Math.PI)
      const p = pose(swing).map(([x, y, v]) => [reflected ? W - x : x, y, v])
      tracker.update([p], W, H, time)
    }
    assert.equal(tracker.coach.reps.length, 3, `${fps} fps, reflected=${reflected}`)
  }
})
