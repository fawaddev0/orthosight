import { SIDES, Smoother, angle, distance, penalty } from './geometry.js'
import { MIN_REP_SCORE, categoryFor } from './rep-quality.js'

export const PENDULUM_MODES = ['forward-backward', 'side-to-side']
const visible = (p, w, h) => Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(Number.isFinite) && p[2] >= .4 && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h
const tips = { elbow: 'Let your arm hang with a steady elbow angle', torso: 'Keep your torso steadier', tempo: 'Use a slow, even swing', consistency: 'Keep your swings even' }

// The selected view puts the intended swing in the image plane. Depth and
// physical support contact cannot be established from these 2D landmarks.
export class PendulumTracker {
  constructor({ arm = 'left', mode = 'forward-backward' } = {}) {
    if (!['left', 'right'].includes(arm) || !PENDULUM_MODES.includes(mode)) throw new Error('Unsupported pendulum arm or mode')
    this.arm = arm
    this.mode = mode
    this.view = mode === 'forward-backward' ? 'side' : 'front'
    this.coach = { reps: [], attempts: [], stage: 'POSITION' }
    this.resetTracking()
  }
  resetTracking() {
    this.reference = null
    this.calibration = null
    this.pending = null
    this.lastTime = null
    this.missingSince = null
    this.feedback = null
    this.lastRange = null
    this.smoother = new Smoother(.65)
    this.coach.stage = 'POSITION'
  }
  result(phase, cue, extra = {}) {
    this.coach.stage = phase
    return { phase, cue, depth: '—', progress: 0, view: this.view, rep: null, ...extra }
  }
  pause(time, immediate = false) {
    this.missingSince ??= time
    if (immediate || time - this.missingSince > .8) {
      this.resetTracking()
      this.missingSince = time
    }
    return this.result('POSITION', `Keep your ${this.arm} shoulder, elbow, wrist and hips visible`)
  }
  update(bodies, w, h, time) {
    if (!Number.isFinite(time)) return this.pause(0, true)
    if (this.lastTime !== null && time <= this.lastTime) return this.result('TRACKING', 'Waiting for the next camera frame')
    if (this.lastTime !== null && time - this.lastTime > .8) this.resetTracking()
    this.lastTime = time
    if (bodies.length !== 1) return this.pause(time, bodies.length > 1)
    const raw = bodies[0], ids = SIDES[this.arm], other = SIDES[this.arm === 'left' ? 'right' : 'left']
    const required = [ids.shoulder, ids.elbow, ids.wrist, ids.hip]
    if (this.view === 'front') required.push(other.shoulder, other.hip)
    if (!Array.isArray(raw) || raw.length !== 33 || !required.every(i => visible(raw[i], w, h))) return this.pause(time)
    if (this.missingSince !== null && time - this.missingSince > .8) this.resetTracking()
    this.missingSince = null
    const pts = this.smoother.update(raw.map(p => visible(p, w, h) ? p : [0, 0, 0]))
    const sh = pts[ids.shoulder], el = pts[ids.elbow], wr = pts[ids.wrist], hip = pts[ids.hip]
    const length = distance(sh, el) + distance(el, wr), torso = distance(sh, hip)
    const elbow = angle(sh, el, wr)
    const issue = length < h * .08 || torso < h * .08 ? 'Move closer with your moving arm and hips visible'
      : wr[1] - sh[1] < length * .55 || elbow < 140 || (this.view === 'side' && Math.abs(hip[0] - sh[0]) < torso * .4) ? 'Lean forward with support and let the selected arm hang down'
        : null
    if (issue) { this.resetTracking(); return this.result('POSITION', issue) }
    if (visible(raw[other.shoulder], w, h)) {
      const width = distance(sh, pts[other.shoulder]) / torso
      if ((this.view === 'side' && width > .75) || (this.view === 'front' && width < .3)) {
        this.resetTracking()
        return this.result('POSITION', `Use a ${this.view} view so the selected swing is visible`)
      }
    }
    const signal = (wr[0] - sh[0]) / length
    if (!this.reference) {
      if (Math.abs(signal) > .25) { this.calibration = null; return this.result('POSITION', 'Let your selected arm hang still below your shoulder') }
      if (!this.calibration || Math.abs(signal - this.calibration.signal) > .04 || distance(sh, this.calibration.shoulder) > torso * .08) {
        this.calibration = { time, signal, shoulder: [...sh] }
      }
      if (time - this.calibration.time < .5) return this.result('CALIBRATING', 'Hold your starting position briefly')
      this.reference = { signal, upper: (el[0] - sh[0]) / distance(sh, el), length, torso, shoulder: [...sh], vector: [hip[0] - sh[0], hip[1] - sh[1]], elbow }
    }
    const ref = this.reference
    const drift = distance(sh, ref.shoulder) / ref.torso
    const turn = Math.hypot(hip[0] - sh[0] - ref.vector[0], hip[1] - sh[1] - ref.vector[1]) / ref.torso
    if (drift > .65 || turn > .65 || Math.abs(length / ref.length - 1) > .3) {
      this.resetTracking(); return this.result('POSITION', 'Settle into position, then let your arm hang still')
    }
    const value = signal - ref.signal, sign = value > .06 ? 1 : value < -.06 ? -1 : 0
    const upper = (el[0] - sh[0]) / distance(sh, el) - ref.upper
    if (!this.pending && sign) this.pending = this.newCycle(sign, time, value, upper)
    let rep = null
    if (this.pending) {
      const p = this.pending
      p.min = Math.min(p.min, value); p.max = Math.max(p.max, value)
      p.upperMin = Math.min(p.upperMin, upper); p.upperMax = Math.max(p.upperMax, upper)
      p.elbow = Math.max(p.elbow, Math.abs(elbow - ref.elbow))
      p.torso = Math.max(p.torso, drift, turn)
      if (time - p.start > 12) { this.pending = null; return this.result('READY', 'Start a fresh, complete swing') }
      if (!p.opposite && sign === -p.sign) {
        if (time - p.start < .2) { this.pending = null; return this.result('READY', 'Use a slow, even swing') }
        p.opposite = time
      } else if (p.opposite && sign === p.sign) {
        const duration = time - p.start, range = p.max - p.min
        if (duration >= .6 && time - p.opposite >= .2 && range >= .16 && p.upperMax - p.upperMin >= .08) {
          const attempt = this.score(p, time)
          this.coach.attempts.push(attempt)
          if (attempt.score >= MIN_REP_SCORE) { rep = attempt; this.coach.reps.push(rep) }
          this.feedback = { cue: rep ? rep.cue : `Not counted. ${tips[attempt.main_fault] || 'Keep your swings controlled'}`, until: time + 2 }
          this.lastRange = range
        }
        // Completion is also the start of the next cycle, so continuous
        // swings count once per full period without losing every other rep.
        this.pending = this.newCycle(sign, time, value, upper)
      }
    }
    const p = this.pending
    return this.result(p ? p.opposite ? 'RETURN' : 'SWING' : 'READY',
      this.feedback?.until > time ? this.feedback.cue : p ? 'Complete the swing and return to the same side' : 'Gently swing your hanging arm',
      { rep, depth: `${Math.round(Math.atan(value) * 180 / Math.PI)}°`, progress: rep ? 100 : p ? p.opposite ? 75 : 25 : 0, points: pts, side: this.arm })
  }
  newCycle(sign, time, value, upper) {
    return { sign, start: time, opposite: null, min: value, max: value, upperMin: upper, upperMax: upper, elbow: 0, torso: 0 }
  }
  score(p, time) {
    const duration = time - p.start, range = p.max - p.min
    const balance = Math.abs((p.opposite - p.start) / duration - .5)
    const lost = { elbow: penalty(p.elbow, [25, 10, 40]), torso: penalty(p.torso, [40, .08, .35]),
      tempo: penalty(duration, [10, 5, 10]) + penalty(duration, [10, 1.2, .6], true) + penalty(balance, [5, .15, .4]),
      consistency: this.lastRange ? penalty(Math.abs(range / this.lastRange - 1), [20, .25, 1]) : 0 }
    const score = Math.max(0, Math.round(100 - Object.values(lost).reduce((sum, n) => sum + n, 0)))
    const fault = Object.keys(lost).sort((a, b) => lost[b] - lost[a])[0]
    const main_fault = lost[fault] >= 3 ? fault : null, category = categoryFor(score)
    return { rep: this.coach.reps.length + 1, exercise: 'pendulum', arm: this.arm, mode: this.mode,
      start_s: p.start, bottom_s: p.opposite, time_s: time, view: this.view, score, category, valid: score >= MIN_REP_SCORE,
      measured: { swing_range: range, upper_arm_range: p.upperMax - p.upperMin, elbow_change: p.elbow, torso_drift: p.torso, tempo: duration }, points_lost: lost, main_fault,
      cue: main_fault ? `${category} rep. ${tips[main_fault]}` : `${category} rep — steady swing`, live_faults: [] }
  }
}
