import { CORRECTION_CONFIRM_MS, NOTE_VISIBLE_MS, CORRECTION_RECOVERY_MS } from './tracking-policy.js'

export class CoachFeedbackController {
  constructor(now = 0) { this.reset(now) }
  reset(now = 0) { this.display = { key: 'initial', text: 'Start a session to begin', kind: 'instruction' }; this.shownAt = now; this.issue = null; this.clearSince = null; this.lastObservation = null }
  update(tracking, now, observed = true) {
    if (tracking.transition) {
      this.issue = null; this.clearSince = null
      this.display = { key: 'rest-transition', text: tracking.cue, kind: 'transition' }; this.shownAt = now
      return this.display.text
    }
    const operational = tracking.pauseReason === 'person-discontinuity'
    if (operational) {
      this.issue = null; this.clearSince = null
      if (this.display.key !== 'operational') { this.display = { key: 'operational', text: tracking.cue, kind: 'operational' }; this.shownAt = now }
      return this.display.text
    }
    if (!observed || tracking.issueUnknown || (this.lastObservation !== null && now - this.lastObservation > 800)) {
      if (this.issue && !this.issue.confirmed) this.issue = null
      this.clearSince = null
    }
    if (observed) this.lastObservation = now
    const key = observed && !tracking.issueUnknown ? tracking.issueKey : null
    if (key) {
      this.clearSince = null
      if (!this.issue || this.issue.key !== key) this.issue = { key, text: tracking.cue, since: now, confirmed: false }
      else { this.issue.text = tracking.cue; if (now - this.issue.since >= CORRECTION_CONFIRM_MS) this.issue.confirmed = true }
    } else if (observed && !tracking.issueUnknown && this.issue) {
      if (!this.issue.confirmed) this.issue = null
      else { this.clearSince ??= now; if (now - this.clearSince >= CORRECTION_RECOVERY_MS) { this.issue = null; this.clearSince = null } }
    }
    let next = { key: `phase:${tracking.phase}`, text: tracking.cue, kind: 'instruction' }
    if (this.issue?.confirmed && key === this.issue.key) next = { key: `issue:${key}`, text: this.issue.text, kind: 'correction' }
    else if (this.issue?.confirmed && this.display.kind === 'correction') next = this.display
    else if (key || !observed || tracking.issueUnknown) next = this.display
    if (next.key !== this.display.key && (this.display.kind === 'operational' || now - this.shownAt >= NOTE_VISIBLE_MS)) { this.display = next; this.shownAt = now }
    return this.display.text
  }
}
