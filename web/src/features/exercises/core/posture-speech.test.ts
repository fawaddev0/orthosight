import { describe, expect, it, vi } from 'vitest'
import { PostureSpeech } from './posture-speech'
const local = { lang: 'en-US', localService: true } as SpeechSynthesisVoice
function setup(voices = [local]) {
  const spoken: SpeechSynthesisUtterance[] = []
  const synth = { getVoices: vi.fn(() => voices), speak: vi.fn((u: SpeechSynthesisUtterance) => spoken.push(u)), cancel: vi.fn() }
  const speech = new PostureSpeech(synth, text => ({ text }) as SpeechSynthesisUtterance)
  const finish = () => { const u = spoken.at(-1); u?.onend?.call(u, {} as SpeechSynthesisEvent) }
  const frame = (now: number, phase = 'READY', extra: Partial<Parameters<PostureSpeech['update']>[0]> = {}) => speech.update({ now, phase, reliable: true, observedIssue: null, issue: null, transition: false, ...extra })
  return { speech, synth, spoken, voices, finish, frame }
}
describe('posture voice feedback', () => {
  it('guides setup, arm position, stable hold and release without repeating a brief pause', () => {
    const { speech, frame, finish, spoken } = setup()
    speech.setEnabled(true); frame(0); finish(); frame(100); frame(500); frame(850); finish()
    frame(900, 'HOLD'); frame(1300, 'HOLD'); frame(1650, 'HOLD'); finish()
    frame(1700, 'HOLD', { reliable: false }); frame(1800, 'HOLD'); frame(2600, 'HOLD')
    frame(2700, 'REST', { transition: true }); finish(); frame(2800, 'REST')
    expect(spoken.map(u => u.text)).toEqual(['Face the camera.', 'Bring your upper arm across your chest.', 'Hold there, and keep your torso steady.', 'Hold complete. Release your arm and rest.'])
    expect(spoken.every(u => u.voice === local)).toBe(true)
  })
  it('gives setup even when the first tracking observation is unreliable', () => {
    const { speech, frame, spoken, synth } = setup()
    speech.setEnabled(true); frame(0, 'READY', { reliable: false })
    expect(spoken.map(u => u.text)).toEqual(['Face the camera.'])
    frame(100, 'READY', { reliable: false }); expect(synth.cancel).not.toHaveBeenCalled()
  })
  it('cancels on tracking loss, mute and reset and ignores late callbacks', () => {
    const { speech, synth, frame, finish, spoken } = setup()
    speech.setEnabled(true); frame(0); finish(); frame(100); frame(850)
    frame(900, 'READY', { reliable: false }); expect(synth.cancel).toHaveBeenCalledTimes(1)
    speech.reset(); frame(1000); finish(); frame(1100); frame(1850)
    spoken[1].onend?.call(spoken[1], {} as SpeechSynthesisEvent)
    speech.setEnabled(false); expect(synth.cancel).toHaveBeenCalledTimes(2)
    speech.setEnabled(true); speech.reset(); frame(2000); speech.reset()
    expect(synth.cancel).toHaveBeenCalledTimes(3)
  })
  it('does not replay stale corrections when voices arrive late', () => {
    const { speech, voices, frame, spoken } = setup([])
    const issue = { key: 'arm', text: 'Hold your arm across your chest.', confirmed: true }
    speech.setEnabled(true); frame(0); frame(500, 'HOLD', { observedIssue: 'arm', issue }); voices.push(local)
    frame(1000, 'HOLD', { observedIssue: 'arm', issue }); expect(spoken).toHaveLength(0)
    frame(1500, 'HOLD'); frame(2250, 'HOLD'); frame(2500, 'HOLD', { observedIssue: 'arm', issue }); frame(3000, 'HOLD', { observedIssue: 'arm', issue }); frame(3500, 'HOLD', { observedIssue: 'arm', issue }); frame(4000, 'HOLD', { observedIssue: 'arm', issue }); frame(4500, 'HOLD', { observedIssue: 'arm', issue })
    expect(spoken).toHaveLength(1)
  })
  it('preempts stale positioning for a confirmed setup correction and prioritizes release', () => {
    const { speech, frame, finish, synth, spoken } = setup()
    const issue = { key: 'framing', text: 'Face the camera and move slightly closer.', confirmed: true }
    speech.setEnabled(true); frame(0); finish(); frame(100); frame(500); frame(850)
    frame(1000, 'READY', { observedIssue: 'framing', issue })
    expect(synth.cancel).toHaveBeenCalledTimes(1)
    expect(spoken.at(-1)?.text).toBe(issue.text)
    frame(1100, 'REST', { transition: true })
    expect(synth.cancel).toHaveBeenCalledTimes(2)
    expect(spoken.at(-1)?.text).toBe('Hold complete. Release your arm and rest.')
  })
  it('tolerates absent and failing speech APIs', () => {
    const missing = new PostureSpeech(null, null); missing.setEnabled(true)
    expect(() => missing.update({ now: 0, reliable: true, phase: 'READY', observedIssue: null, issue: null, transition: false })).not.toThrow()
    const { speech, synth, frame } = setup(); synth.speak.mockImplementation(() => { throw new Error('blocked') }); speech.setEnabled(true)
    expect(() => { frame(0); speech.reset() }).not.toThrow()
  })
})
