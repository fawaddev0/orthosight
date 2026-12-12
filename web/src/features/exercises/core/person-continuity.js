import { distance } from './geometry.js'
import { landmarkVisible } from './exercise-landmarks.js'

export class PersonContinuity {
  constructor() { this.reset() }
  reset() { this.reference = null; this.scale = null; this.candidate = null; this.lastEvidence = null }
  update(points, width, height, now, count) {
    if (count > 1) { this.reset(); return { status: 'discontinuity', reason: 'multiple-people' } }
    const anchors = [11, 12, 23, 24]
    const valid = i => landmarkVisible(points?.[i], width, height)
    const current = Object.fromEntries(anchors.filter(valid).map(i => [i, points[i].slice(0, 2)]))
    const keys = Object.keys(current).map(Number)
    if (this.lastEvidence !== null && now - this.lastEvidence > 800) this.reset()
    const torso = valid(11) && valid(23) ? distance(current[11], current[23]) : valid(12) && valid(24) ? distance(current[12], current[24]) : null
    const shoulders = valid(11) && valid(12) ? distance(current[11], current[12]) : null
    if (!this.reference) {
      if (keys.length < 2 || !(torso > 1 || shoulders > 1)) return { status: 'uncertain', reason: 'missing-anchors' }
      this.reference = current; this.scale = torso > 1 ? { value: torso, limit: .75 } : { value: shoulders, limit: 1.5 }; this.lastEvidence = now
      return { status: 'same', reason: null }
    }
    const common = keys.filter(i => this.reference[i])
    const separated = common.some((a, i) => common.slice(i + 1).some(b => distance(this.reference[a], this.reference[b]) > this.scale.value * .1))
    if (common.length < 2 || !separated) return { status: 'uncertain', reason: 'missing-anchors' }
    this.lastEvidence = now
    const moves = common.map(i => distance(current[i], this.reference[i])).sort((a, b) => a - b)
    const displacement = moves[Math.floor((moves.length - 1) / 2)]
    const comparableScale = this.scale.limit === .75 ? torso : shoulders
    const ratio = comparableScale ? comparableScale / this.scale.value : 1
    const changed = displacement > this.scale.value * this.scale.limit || ratio > 1.8 || ratio < 1 / 1.8
    if (changed) {
      if (!this.candidate) this.candidate = { since: now, points: current }
      else {
        const shared = common.filter(i => this.candidate.points[i])
        const compatible = shared.length >= 2 && shared.every(i => distance(current[i], this.candidate.points[i]) < this.scale.value * .5)
        if (!compatible) this.candidate = { since: now, points: current }
        else if (now - this.candidate.since >= 100) {
          this.reference = current; this.candidate = null
          if (torso > 1) this.scale = { value: torso, limit: .75 }
          else if (shoulders > 1) this.scale = { value: shoulders, limit: 1.5 }
          return { status: 'discontinuity', reason: 'subject-change' }
        }
      }
      return { status: 'uncertain', reason: 'possible-subject-change' }
    }
    this.candidate = null
    for (const i of keys) {
      const old = this.reference[i]
      this.reference[i] = old ? [old[0] + .15 * (current[i][0] - old[0]), old[1] + .15 * (current[i][1] - old[1])] : current[i]
    }
    if (torso > 1) this.scale = this.scale.limit === .75 ? { value: this.scale.value * .95 + torso * .05, limit: .75 } : { value: torso, limit: .75 }
    return { status: 'same', reason: null }
  }
}
