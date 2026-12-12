import { SIDES, Smoother, distance } from './geometry.js'
import { categoryFor } from './rep-quality.js'
import { crossoverLandmarks, landmarkVisible } from './exercise-landmarks.js'
import { HOLD_SECONDS, REST_SECONDS, HOLD_ENTRY, HOLD_RETENTION, RELEASE_CROSSING, ARM_ENTRY, ARM_RETENTION, RELEASE_CONFIRM_SECONDS, INTERRUPTION_SECONDS } from './tracking-policy.js'

// Never display zero until the full observed duration has actually elapsed.
const remaining = (seconds, duration) => `${(Math.ceil(Math.max(0, duration - seconds) * 10) / 10).toFixed(1)}s`

export class CrossoverTracker {
  constructor({ arm = 'left' } = {}) {
    this.definition = crossoverLandmarks(arm)
    this.arm = arm; this.coach = { reps: [], attempts: [], stage: 'POSITION' }
    this.locked = false; this.rest = 0; this.lastResetReason = null; this.resetTracking()
  }
  resetTracking(reason = 'tracking-reset') {
    this.pending = null; this.lastTime = null; this.validLast = false; this.missingSince = null
    this.releaseSince = null; this.driftReference = null; this.framingIssue = false; if (!this.locked) this.rest = 0; this.released = false; this.smoother = new Smoother(.65)
    this.lastResetReason = reason; this.coach.stage = 'POSITION'
  }
  result(phase, cue, extra = {}) {
    this.coach.stage = phase
    return { phase, cue, depth: '—', progress: 0, view: 'front', rep: null, measurementStatus: 'active', pauseReason: null, lastResetReason: this.lastResetReason, ...extra }
  }
  pause(time, reason, cue, { issue = reason, unknown = false } = {}) {
    this.validLast = false
    this.missingSince ??= time
    if (unknown) this.releaseSince = null
    if (time - this.missingSince > INTERRUPTION_SECONDS) {
      if (this.pending) this.lastResetReason = reason
      this.pending = null
      if (this.locked) this.released = false
    }
    const phase = this.locked ? 'REST' : this.pending ? 'HOLD' : 'POSITION'
    const seconds = this.locked ? this.rest : this.pending?.elapsed
    const duration = this.locked ? REST_SECONDS : HOLD_SECONDS
    return this.result(phase, cue, { measurementStatus: 'paused', pauseReason: reason, issueKey: issue, issueUnknown: unknown,
      depth: seconds == null ? '—' : remaining(seconds, duration), progress: seconds == null ? 0 : Math.min(100, seconds / duration * 100) })
  }
  update(bodies, w, h, time, continuity = 'same') {
    if (!Number.isFinite(time)) { this.resetTracking('invalid-time'); return this.result('POSITION', 'Waiting for a valid camera frame', { measurementStatus: 'paused', pauseReason: 'camera-gap', issueUnknown: true }) }
    if (this.lastTime !== null && time <= this.lastTime) return this.pause(time, 'camera-gap', 'Waiting for the next camera frame', { unknown: true })
    const dt = this.lastTime === null ? 0 : time - this.lastTime
    this.lastTime = time
    if (dt > INTERRUPTION_SECONDS) { this.pending = null; this.validLast = false; this.released = false; this.releaseSince = null; this.lastResetReason = 'camera-gap'; this.smoother.reset() }
    if (bodies.length > 1 || continuity === 'discontinuity') { this.resetTracking('person-discontinuity'); this.lastTime = time; return this.pause(time, 'person-discontinuity', bodies.length > 1 ? 'Multiple people detected. Please exercise alone.' : 'Tracking changed. Set up again.', { unknown: true }) }
    const ids = SIDES[this.arm], other = SIDES[this.arm === 'left' ? 'right' : 'left'], raw = bodies.length === 1 ? bodies[0] : null
    if (continuity === 'uncertain') return this.pause(time, 'tracking-uncertain', 'Keep your shoulders and hips visible', { unknown: true })
    if (!Array.isArray(raw) || !this.definition.indexes.every(i => landmarkVisible(raw[i], w, h))) return this.pause(time, 'missing-joints', 'Show both shoulders, hips, and your selected elbow and wrist', { issue: 'missing-joints' })
    const pts = this.smoother.update(Array.from({ length: 33 }, (_, i) => landmarkVisible(raw[i], w, h) ? raw[i] : [0, 0, 0]))
    const sh = pts[ids.shoulder], el = pts[ids.elbow], hip = pts[ids.hip], opposite = pts[other.shoulder]
    const width = distance(sh, opposite), torso = distance(sh, hip), upper = distance(sh, el), shortSide = Math.min(w, h)
    const badSize = width < Math.max(12, .02 * shortSide) || torso < Math.max(24, .04 * shortSide) || upper < Math.max(8, .015 * shortSide)
    this.framingIssue = badSize || width / torso < (this.framingIssue ? .33 : .3)
    if (this.framingIssue) return this.pause(time, 'framing', 'Face the camera and move slightly closer', { issue: 'framing' })
    const crossing = ((el[0]-sh[0])*(opposite[0]-sh[0])+(el[1]-sh[1])*(opposite[1]-sh[1])) / (width*width)
    const armOffset = Math.abs(el[1]-sh[1]) / torso
    const entry = crossing >= HOLD_ENTRY && armOffset < ARM_ENTRY
    const holding = crossing >= HOLD_RETENTION && armOffset <= ARM_RETENTION
    const released = crossing < RELEASE_CROSSING || armOffset > ARM_RETENTION
    const reference = this.driftReference || this.pending
    if (reference) {
      const drift = Math.max(distance(sh,reference.shoulder),distance(hip,reference.hip)) / reference.torso
      if (drift > (this.driftReference ? .585 : .65)) {
        this.driftReference ||= { shoulder: reference.shoulder, hip: reference.hip, torso: reference.torso }
        return this.pause(time, 'torso-drift', 'Keep your torso steady', { issue: 'torso-drift' })
      }
      this.driftReference = null
    }
    if (this.locked) {
      if (!released) {
        if (entry) {
          this.releaseSince ??= time
          if (time - this.releaseSince >= RELEASE_CONFIRM_SECONDS) { this.rest = 0; this.released = false; this.lastResetReason = 'rest-reentry' }
        } else this.releaseSince = null
        return this.pause(time, 'rest-not-released', 'Relax and release your arm before the next hold', { issue: 'rest-not-released' })
      }
      this.releaseSince = null
      const observed = this.validLast && dt <= INTERRUPTION_SECONDS ? dt : 0
      this.rest += observed; this.validLast = true; this.missingSince = null; this.released = true
      if (this.rest >= REST_SECONDS) { this.locked = false; this.rest = 0; this.released = false; this.validLast = false }
      else return this.result('REST', 'Relax and release your arm; rest before the next hold', { depth: remaining(this.rest, REST_SECONDS), progress: Math.min(100,this.rest/REST_SECONDS*100), points: pts, side: this.arm })
    }
    if (!this.pending) {
      this.validLast = true; this.missingSince = null; this.releaseSince = null
      if (!entry) return this.result('READY', 'Bring your selected upper arm across your chest', { points: pts, side: this.arm })
      this.pending = { start: time, elapsed: 0, shoulder: [...sh], hip: [...hip], crossing, drift: 0, variation: 0, torso }
      this.validLast = false
    }
    if (!holding) {
      if (released) {
        this.releaseSince ??= time
        if (time - this.releaseSince >= RELEASE_CONFIRM_SECONDS) {
          this.pending = null; this.validLast = false; this.missingSince = null; this.releaseSince = null; this.lastResetReason = 'released'
          return this.result('READY', 'Bring your selected upper arm across your chest', { points: pts, side: this.arm })
        }
      } else this.releaseSince = null
      return this.pause(time, released ? 'release-pending' : 'position-uncertain', 'Hold your upper arm across your chest', { issue: 'arm-position' })
    }
    this.releaseSince = null
    const p = this.pending, observed = this.validLast && dt <= INTERRUPTION_SECONDS ? dt : 0
    p.drift = Math.max(p.drift, Math.max(distance(sh,p.shoulder),distance(hip,p.hip))/p.torso)
    p.variation = Math.max(p.variation, Math.abs(crossing-p.crossing)); p.elapsed += observed
    this.validLast = true; this.missingSince = null
    if (p.elapsed >= HOLD_SECONDS) {
      const lost = { torso: Math.min(45,Math.max(0,(p.drift-.06)/.35*45)), stability: Math.min(35,Math.max(0,(p.variation-.05)/.35*35)) }
      const score = Math.max(0,Math.round(100-lost.torso-lost.stability)), category = categoryFor(score), fault = lost.torso >= lost.stability ? 'torso' : 'stability', main_fault = lost[fault] >= 3 ? fault : null
      const attempt = { rep:this.coach.reps.length+1,exercise:'crossover-arm-stretch',arm:this.arm,start_s:p.start,bottom_s:p.start,time_s:time,view:'front',score,category,valid:score>=60,measured:{hold_s:p.elapsed,torso_drift:p.drift,upper_arm_variation:p.variation},points_lost:lost,main_fault,cue:`${category} hold — keep your upper arm and torso steady`,live_faults:[] }
      this.coach.attempts.push(attempt); this.coach.reps.push(attempt)
      this.pending = null; this.locked = true; this.rest = 0; this.released = false; this.validLast = false
      return this.result('REST', `Hold complete. Release your arm and rest for ${REST_SECONDS} seconds`, { rep: attempt, transition: true, depth:remaining(0, REST_SECONDS), progress:0, points:pts, side:this.arm })
    }
    return this.result('HOLD', 'Hold your upper arm across your chest steadily', { depth:remaining(p.elapsed, HOLD_SECONDS),progress:Math.min(100,p.elapsed/HOLD_SECONDS*100),points:pts,side:this.arm })
  }
}
