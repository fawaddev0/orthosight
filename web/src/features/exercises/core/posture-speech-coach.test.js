import { describe, expect, it, vi } from 'vitest'
import { CoachFeedbackController } from './coach-feedback.js'
import { PostureSpeech } from './posture-speech'
function setup() {
  const spoken = [], synth = { getVoices: () => [{ lang: 'en-US', localService: true }], speak: vi.fn(u => spoken.push(u)), cancel: vi.fn() }
  const speech = new PostureSpeech(synth, text => ({ text })), feedback = new CoachFeedbackController(0)
  const feed = (now, key = null, reliable = true) => {
    const tracking = { phase: 'HOLD', cue: key === 'arm' ? 'Hold your arm across your chest.' : 'Keep your torso steady.', issueKey: key, issueUnknown: !reliable }
    feedback.update(tracking, now, reliable)
    speech.update({ now, reliable, phase: tracking.phase, observedIssue: key, issue: feedback.issue, transition: false })
  }
  const finish = () => spoken.at(-1)?.onend?.()
  speech.setEnabled(true); feed(0); finish()
  return { feed, speech, synth, spoken, finish, feedback }
}
describe('real coach speech confirmation', () => {
  it('waits for sustained faults, ignores A-B-A retained notes, and rearms after clean recovery', () => {
    const { feed, spoken, finish } = setup()
    for (let t = 500; t <= 2500; t += 500) feed(t, 'arm')
    expect(spoken.map(u => u.text)).toEqual(['Face the camera.', 'Hold your arm across your chest.'])
    finish(); feed(2550, 'torso'); feed(2600, 'arm'); expect(spoken).toHaveLength(2)
    for (let t = 3000; t <= 4500; t += 500) feed(t, 'arm')
    expect(spoken).toHaveLength(2)
    feed(5000); feed(5750); feed(6000, 'arm')
    for (let t = 6500; t <= 8000; t += 500) feed(t, 'arm')
    expect(spoken).toHaveLength(3)
  })
  it('resets confirmation after gaps and waits four seconds between corrections', () => {
    const { feed, spoken, finish } = setup()
    feed(500, 'arm'); feed(1000, 'arm'); feed(1900, 'arm'); feed(2400, 'arm'); feed(2900, 'arm'); feed(3400, 'arm')
    expect(spoken).toHaveLength(1); feed(3900, 'arm'); expect(spoken).toHaveLength(2); finish()
    for (let t = 4000; t <= 6000; t += 500) feed(t, 'torso')
    expect(spoken).toHaveLength(2)
    for (let t = 6500; t <= 8000; t += 500) feed(t, 'torso')
    expect(spoken).toHaveLength(3)
  })
})

describe('voice cues with the real crossover tracker', () => {
  it('announces positioning, stable hold and release as the tracker progresses', async () => {
    const { CrossoverTracker } = await import('./crossover-tracker.js')
    const spoken = [], synth = { getVoices: () => [{ lang: 'en-US', localService: true }], speak: u => { spoken.push(u.text); u.onend() }, cancel: vi.fn() }
    const speech = new PostureSpeech(synth, text => ({ text })), feedback = new CoachFeedbackController(0), tracker = new CrossoverTracker()
    const body = cross => {
      const p = Array.from({ length: 33 }, () => [0, 0, 0])
      p[11] = [300, 200, 1]; p[12] = [500, 200, 1]; p[23] = [310, 500, 1]; p[24] = [490, 500, 1]
      p[13] = [cross ? 400 : 300, cross ? 210 : 350, 1]; p[15] = [p[13][0] + 60, p[13][1] + 30, 1]
      return p
    }
    speech.setEnabled(true)
    for (let i = 0; i < 135; i++) {
      const now = i * 100, tracking = tracker.update([body(i >= 20)], 800, 800, now / 1000)
      feedback.update(tracking, now)
      speech.update({ now, reliable: !tracking.issueUnknown, phase: tracking.phase, observedIssue: tracking.issueKey ?? null, issue: feedback.issue, transition: Boolean(tracking.transition) })
    }
    expect(spoken).toEqual(['Face the camera.', 'Bring your upper arm across your chest.', 'Hold there, and keep your torso steady.', 'Hold complete. Release your arm and rest.'])
  })
})

describe('voice guidance for interrupted holds', () => {
  it('cancels an obsolete hold cue and cues the next real attempt', async () => {
    const { CrossoverTracker } = await import('./crossover-tracker.js')
    const spoken = [], synth = { getVoices: () => [{ lang: 'en-US', localService: true }], speak: vi.fn(u => { spoken.push(u); if (!u.text.startsWith('Hold there')) u.onend() }), cancel: vi.fn() }
    const speech = new PostureSpeech(synth, text => ({ text })), feedback = new CoachFeedbackController(0), tracker = new CrossoverTracker()
    const body = cross => {
      const p = Array.from({ length: 33 }, () => [0, 0, 0])
      p[11] = [300, 200, 1]; p[12] = [500, 200, 1]; p[23] = [310, 500, 1]; p[24] = [490, 500, 1]
      p[13] = [cross ? 400 : 300, cross ? 210 : 350, 1]; p[15] = [p[13][0] + 60, p[13][1] + 30, 1]
      return p
    }
    speech.setEnabled(true)
    const feed = (from, to, cross) => {
      for (let i = from; i < to; i++) {
        const now = i * 100, tracking = tracker.update([body(cross)], 800, 800, now / 1000)
        feedback.update(tracking, now)
        speech.update({ now, reliable: !tracking.issueUnknown, phase: tracking.phase, observedIssue: tracking.issueKey ?? null, issue: feedback.issue, transition: Boolean(tracking.transition) })
      }
    }
    feed(0, 20, false); feed(20, 45, true)
    expect(spoken.filter(u => u.text.startsWith('Hold there'))).toHaveLength(1)
    feed(45, 65, false)
    expect(synth.cancel).toHaveBeenCalled()
    expect(tracker.coach.stage).toBe('READY')
    feed(65, 95, true)
    expect(spoken.filter(u => u.text.startsWith('Hold there'))).toHaveLength(2)
  })
})
