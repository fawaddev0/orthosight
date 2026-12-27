type Cue = { key: string; text: string }
type Frame = {
  now: number
  reliable: boolean
  phase: string
  observedIssue: string | null
  issue: { key: string; text: string; confirmed: boolean } | null
  transition: boolean
}
type SpeechEngine = Pick<SpeechSynthesis, 'getVoices' | 'speak' | 'cancel'>
type UtteranceFactory = (text: string) => SpeechSynthesisUtterance

/** Speaks only current, sustained observations; never queues obsolete guidance. */
export class PostureSpeech {
  private enabled = false
  private speaking: SpeechSynthesisUtterance | null = null
  private speakingKey: string | null = null
  private announcedSetup = false
  private announcedPosition = false
  private announcedHold = false
  private holdSince: number | null = null
  private positionSince: number | null = null
  private processedIssue: string | null = null
  private lastConfirmedIssue: string | null = null
  private clearSince: number | null = null
  private lastCorrectionAt = -Infinity
  private inRest = false
  private lastFrame: number | null = null

  private readonly engine: SpeechEngine | null
  private readonly createUtterance: UtteranceFactory | null
  constructor(engine: SpeechEngine | null, createUtterance: UtteranceFactory | null) {
    this.engine = engine
    this.createUtterance = createUtterance
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (!enabled) this.cancel()
  }

  update(frame: Frame): void {
    if (!this.enabled) return
    const gap = this.lastFrame !== null && frame.now - this.lastFrame > 800
    this.lastFrame = frame.now
    if (!this.announcedSetup) {
      this.announcedSetup = true
      this.say({ key: 'setup', text: 'Face the camera.' })
      return
    }
    if (!frame.reliable || gap) {
      this.holdSince = null
      this.positionSince = null
      this.clearSince = null
      if (this.speakingKey !== 'setup') this.cancel()
      return
    }
    if (frame.phase !== 'HOLD') {
      if (this.speakingKey === 'hold') this.cancel()
      this.announcedHold = false
    }
    if (frame.phase !== 'READY' && this.speakingKey === 'position') this.cancel()
    if (frame.transition && !this.inRest) {
      this.inRest = true
      this.announcedHold = false
      this.announcedPosition = false
      this.holdSince = null
      this.positionSince = null
      this.cancel()
      this.say({ key: 'release', text: 'Hold complete. Release your arm and rest.' })
      return
    }
    if (frame.phase !== 'REST') this.inRest = false
    if (frame.observedIssue) this.clearSince = null
    else {
      this.clearSince ??= frame.now
      if (frame.now - this.clearSince >= 750) { this.processedIssue = null; this.lastConfirmedIssue = null }
    }
    const currentIssue = frame.issue?.confirmed && frame.issue.key === frame.observedIssue ? frame.issue : null
    if (currentIssue && this.lastConfirmedIssue !== currentIssue.key) {
      if (this.lastConfirmedIssue !== null) this.processedIssue = null
      this.lastConfirmedIssue = currentIssue.key
    }
    if (this.speakingKey?.startsWith('issue:') && this.speakingKey !== `issue:${currentIssue?.key}`) this.cancel()
    if (frame.observedIssue) {
      if (currentIssue && ['framing', 'missing-joints'].includes(currentIssue.key) && this.speakingKey !== 'setup' && !this.speakingKey?.startsWith('issue:')) this.cancel()
      this.holdSince = null
      this.positionSince = null
      if (currentIssue && this.processedIssue !== currentIssue.key && frame.now - this.lastCorrectionAt >= 4000 && !this.speaking) {
        this.processedIssue = currentIssue.key
        this.lastCorrectionAt = frame.now
        this.say({ key: `issue:${currentIssue.key}`, text: currentIssue.text })
      }
      return
    }
    if (frame.phase === 'READY') {
      this.holdSince = null
      this.positionSince ??= frame.now
      if (!this.announcedPosition && frame.now - this.positionSince >= 750 && !this.speaking) {
        this.announcedPosition = true
        this.say({ key: 'position', text: 'Bring your upper arm across your chest.' })
      }
    } else if (frame.phase === 'HOLD') {
      this.positionSince = null
      this.holdSince ??= frame.now
      if (!this.announcedHold && frame.now - this.holdSince >= 750 && !this.speaking) {
        this.announcedHold = true
        this.say({ key: 'hold', text: 'Hold there, and keep your torso steady.' })
      }
    } else {
      this.holdSince = null
      this.positionSince = null
    }
  }

  reset(): void {
    this.cancel()
    this.announcedSetup = false
    this.announcedPosition = false
    this.announcedHold = false
    this.holdSince = null
    this.positionSince = null
    this.processedIssue = null
    this.lastConfirmedIssue = null
    this.clearSince = null
    this.lastCorrectionAt = -Infinity
    this.inRest = false
    this.lastFrame = null
  }

  private say(cue: Cue): void {
    try {
      const voice = this.engine?.getVoices().find(item => item.localService && /^en(?:-|$)/i.test(item.lang))
      if (!voice || !this.engine || !this.createUtterance) return
      const utterance = this.createUtterance(cue.text)
      utterance.voice = voice
      utterance.lang = voice.lang
      const finish = () => { if (this.speaking === utterance) { this.speaking = null; this.speakingKey = null } }
      utterance.onend = finish
      utterance.onerror = finish
      this.speaking = utterance
      this.speakingKey = cue.key
      this.engine.speak(utterance)
    } catch {
      this.speaking = null
      this.speakingKey = null
    }
  }

  private cancel(): void {
    if (!this.speaking) return
    this.speaking = null
    this.speakingKey = null
    try { this.engine?.cancel() } catch { /* Speech is optional. */ }
  }
}

export function createPostureSpeech(): PostureSpeech {
  if (typeof window === 'undefined') return new PostureSpeech(null, null)
  const engine = window.speechSynthesis ?? null
  const factory = typeof window.SpeechSynthesisUtterance === 'function'
    ? (text: string) => new window.SpeechSynthesisUtterance(text)
    : null
  return new PostureSpeech(engine, factory)
}
