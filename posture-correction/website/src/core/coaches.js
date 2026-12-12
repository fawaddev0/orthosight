import { angle, joint, median, penalty, distance } from './geometry.js'

const squatSide = { depth: [35, 90, 115], lean: [25, 45, 65], heels: [15, 0.06, 0.18], tempo: [25, 1, 0.4] }
const squatFront = { depth: [40, 90, 115], knees: [35, 0.9, 0.65], tempo: [25, 1, 0.4] }
const pushRules = { depth: [35, 90, 115], body: [30, 0.05, 0.10], tempo: [15, 0.5, 0.2], lockout: [10, 160, 140], head: [10, 30, 50] }
const squatCues = { depth: 'Go a little deeper', lean: 'Keep your chest up', heels: 'Keep your heels down', knees: 'Push your knees out', tempo: 'Slow down on the way down' }
const pushCues = { depth: 'Chest closer to the floor', sag: 'Hips up, squeeze your glutes', pike: 'Hips down, keep a straight line', tempo: 'Slow down on the way down', lockout: 'Lock out your arms at the top', head: 'Keep your head in line' }
const rounded = (v, n = 2) => Number(v.toFixed(n))

export class SquatCoach {
  constructor(fps = 30) { this.fps = fps; this.reps = []; this.stage = 'UP'; this.heelBaseline = []; this.hipHeightBaseline = []; this.resetRep() }
  resetRep() { this.repStart = null; this.minKnee = 180; this.bottomFrame = null; this.maxLean = 0; this.maxHeel = 0; this.maxHipDrop = 0; this.maxHipDropAtDepth = 0; this.minKneeRatio = 9.9; this.frontFrames = 0; this.sideFrames = 0; this.live = {} }
  baseline() { return median(this.heelBaseline) }
  hipBaseline() { return median(this.hipHeightBaseline) }
  update(knee, frame, view = 'side', { lean = 0, heel = 0, kneeRatio = null, hipGap = null } = {}) {
    // Learn a standing hip-to-ankle height only while the knees are extended.
    // A bent-knee posture can therefore never become the depth reference.
    if (view === 'side' && this.stage === 'UP' && knee >= 160 && hipGap > 0) {
      this.hipHeightBaseline = [...this.hipHeightBaseline, hipGap].slice(-60)
    }
    const hipDrop = view === 'side' && hipGap > 0 && this.hipBaseline() > 0
      ? Math.max(0, (this.hipBaseline() - hipGap) / this.hipBaseline()) : 0
    if (this.stage === 'UP' && knee >= 160) {
      let half = null
      if (this.repStart !== null && this.minKnee < 135) { half = this.score(frame); this.reps.push(half) }
      if (view === 'side') this.heelBaseline = [...this.heelBaseline, heel].slice(-60)
      this.resetRep(); return half
    }
    if (this.repStart === null) this.repStart = frame
    if (knee < this.minKnee) { this.minKnee = knee; this.bottomFrame = frame }
    if (view === 'front') {
      this.frontFrames++
      if (kneeRatio !== null && knee < 140) { this.minKneeRatio = Math.min(this.minKneeRatio, kneeRatio); if (kneeRatio < 0.8) this.live.knees ??= frame }
    } else {
      this.sideFrames++; this.maxLean = Math.max(this.maxLean, lean); this.maxHeel = Math.max(this.maxHeel, heel - this.baseline())
      this.maxHipDrop = Math.max(this.maxHipDrop, hipDrop)
      if (lean > 50) this.live.lean ??= frame
      if (knee < 100) this.maxHipDropAtDepth = Math.max(this.maxHipDropAtDepth, hipDrop)
      if (this.stage === 'DOWN' && knee < 100 && hipDrop < 0.15) this.live.depth ??= frame
      if (this.stage === 'DOWN' && heel - this.baseline() > 0.1) this.live.heels ??= frame
    }
    if (this.stage === 'UP' && knee < 100) this.stage = 'DOWN'
    else if (this.stage === 'DOWN' && knee >= 160) { this.stage = 'UP'; const rep = this.score(frame); this.reps.push(rep); this.resetRep(); return rep }
    return null
  }
  score(frame) {
    const view = this.frontFrames > this.sideFrames ? 'front' : 'side'
    // Side-view depth must satisfy both signals: knee flexion and real hip
    // descent. Convert hip travel to an equivalent angle and use the shallower
    // of the two measurements for the depth score.
    const effectiveDepth = view === 'side' && this.hipBaseline() > 0
      ? Math.max(this.minKnee, Math.max(40, Math.min(180, 180 - 500 * this.maxHipDropAtDepth)))
      : this.minKnee
    const measured = { depth: effectiveDepth, tempo: (this.bottomFrame - this.repStart) / this.fps }
    const rules = view === 'side' ? squatSide : squatFront
    if (view === 'side') Object.assign(measured, { hip_drop: this.maxHipDrop, hip_drop_at_depth: this.maxHipDropAtDepth, lean: this.maxLean, heels: this.maxHeel })
    else measured.knees = this.minKneeRatio < 9 ? this.minKneeRatio : 1
    const lost = Object.fromEntries(Object.entries(rules).map(([k, rule]) => [k, penalty(measured[k], rule, ['tempo', 'knees'].includes(k))]))
    const score = Math.round(100 - Object.values(lost).reduce((a, b) => a + b, 0))
    const broken = []
    if (this.minKnee >= 100 || (view === 'side' && this.hipBaseline() > 0 && this.maxHipDropAtDepth < 0.15)) broken.push('depth')
    if (view === 'front' && measured.knees < 0.75) broken.push('knees')
    if (view === 'side' && this.maxLean > 60) broken.push('lean')
    if (view === 'side' && this.maxHeel > 0.15) broken.push('heels')
    const valid = !broken.length && score >= 70
    let fault = broken.find(k => k !== 'depth') || broken[0] || Object.keys(lost).sort((a, b) => lost[b] - lost[a])[0]
    if (!broken.length && lost[fault] < 3) fault = null
    return { rep: this.reps.length + 1, start_s: rounded(this.repStart / this.fps), bottom_s: rounded(this.bottomFrame / this.fps), time_s: rounded(frame / this.fps), view, score, valid, measured, points_lost: lost, main_fault: fault, cue: valid ? (fault ? squatCues[fault] : 'Great rep') : `No rep. ${squatCues[fault || 'depth']}`, live_faults: Object.entries(this.live).map(([fault, f]) => ({ fault, time_s: rounded(f / this.fps) })) }
  }
}

export class PushupCoach {
  constructor(fps = 30) { this.fps = fps; this.reps = []; this.stage = 'UP'; this.topAngle = 0; this.resetRep() }
  resetRep() { this.repStart = null; this.minElbow = 180; this.bottomFrame = null; this.offsets = []; this.maxHead = 0; this.live = {}; this.streak = { sag: 0, pike: 0, head: 0 } }
  abandon() { this.stage = 'UP'; this.topAngle = 0; this.resetRep() }
  update(elbow, offset, head, frame) {
    if (this.stage === 'UP' && elbow >= 150) {
      let half = null
      if (this.repStart !== null && this.minElbow < 140) { half = this.score(frame); this.reps.push(half); this.topAngle = 0 }
      this.resetRep(); this.topAngle = Math.max(this.topAngle, elbow); return half
    }
    if (this.repStart === null) this.repStart = frame
    if (elbow < this.minElbow) { this.minElbow = elbow; this.bottomFrame = frame }
    if (elbow < 140) {
      this.offsets.push(offset); this.maxHead = Math.max(this.maxHead, head)
      for (const [fault, on] of [['sag', offset > 0.07], ['pike', -offset > 0.07], ['head', head > 40]]) {
        this.streak[fault] = on ? this.streak[fault] + 1 : 0
        if (this.streak[fault] === 5) this.live[fault] ??= frame - 4
      }
    }
    if (this.stage === 'UP' && elbow < 100) this.stage = 'DOWN'
    else if (this.stage === 'DOWN' && elbow >= 150) { this.stage = 'UP'; const rep = this.score(frame); this.reps.push(rep); this.resetRep(); this.topAngle = elbow; return rep }
    return null
  }
  score(frame) {
    const percentile = arr => { const s = [...arr].sort((a,b)=>a-b); return s.length ? s[Math.min(s.length-1, Math.ceil(.75*s.length)-1)] : 0 }
    const sag = Math.max(0, percentile(this.offsets)); const pike = Math.max(0, percentile(this.offsets.map(v=>-v)))
    const measured = { depth: this.minElbow, body: Math.max(sag,pike), tempo: (this.bottomFrame-this.repStart)/this.fps, lockout: this.topAngle || 150, head: this.maxHead }
    const lost = Object.fromEntries(Object.entries(pushRules).map(([k, rule])=>[k,penalty(measured[k],rule,['tempo','lockout'].includes(k))]))
    const score = Math.round(100-Object.values(lost).reduce((a,b)=>a+b,0)); const bodyFault = sag >= pike ? 'sag' : 'pike'
    const broken = []; if (measured.body > .09) broken.push(bodyFault); if (this.minElbow >= 100) broken.push('depth')
    const valid = !broken.length && score >= 70
    let fault = broken[0] || Object.keys(lost).sort((a,b)=>lost[b]-lost[a])[0]
    if (!broken.length && lost[fault] < 3) fault = null
    const cueKey = fault === 'body' ? bodyFault : fault
    return { rep: this.reps.length+1, start_s:rounded(this.repStart/this.fps), bottom_s:rounded(this.bottomFrame/this.fps), time_s:rounded(frame/this.fps), view:'side', score, valid, measured, points_lost:lost, main_fault:cueKey, cue:valid?(cueKey?pushCues[cueKey]:'Great rep'):`No rep. ${pushCues[cueKey||'depth']}`, live_faults:Object.entries(this.live).map(([fault,f])=>({fault,time_s:rounded(f/this.fps)})) }
  }
}

export function measureSquat(points, side, width, height) {
  const knee = angle(joint(points, side, 'hip', width, height), joint(points, side, 'knee', width, height), joint(points, side, 'ankle', width, height))
  const sh = joint(points, side, 'shoulder', width, height), hip = joint(points, side, 'hip', width, height)
  const lean = Math.acos(Math.max(-1,Math.min(1,-(sh[1]-hip[1])/(distance(sh,hip)+1e-6))))*180/Math.PI
  const heel=joint(points,side,'heel',width,height), foot=joint(points,side,'foot',width,height), shin=distance(joint(points,side,'knee',width,height),joint(points,side,'ankle',width,height))
  const kneeGap=Math.abs(joint(points,'left','knee',width,height)[0]-joint(points,'right','knee',width,height)[0])
  const ankleGap=Math.abs(joint(points,'left','ankle',width,height)[0]-joint(points,'right','ankle',width,height)[0])
  const ankle=joint(points,side,'ankle',width,height)
  return { knee, lean, heel:(foot[1]-heel[1])/(shin+1e-6), kneeRatio:kneeGap/(ankleGap+1e-6), hipGap:ankle[1]-hip[1] }
}
export function measureSquatFront(points, width, height, hipDrop) { return { knee:hipDrop, kneeRatio:measureSquat(points,'left',width,height).kneeRatio } }
export function measurePushup(points, side, width, height) {
  const elbow = angle(joint(points,side,'shoulder',width,height),joint(points,side,'elbow',width,height),joint(points,side,'wrist',width,height))
  const sh=joint(points,side,'shoulder',width,height),hip=joint(points,side,'hip',width,height),ankle=joint(points,side,'ankle',width,height)
  const length=distance(ankle,sh)+1e-6
  const lineY=sh[1]+(ankle[1]-sh[1])*(hip[0]-sh[0])/(ankle[0]-sh[0]||1e-6)
  const offset=(hip[1]-lineY)/length
  const ear=joint(points,side,'ear',width,height),u=[sh[0]-hip[0],sh[1]-hip[1]],v=[ear[0]-sh[0],ear[1]-sh[1]]
  const head=Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v)+1e-6))))*180/Math.PI
  const knee=angle(joint(points,side,'hip',width,height),joint(points,side,'knee',width,height),ankle)
  const tilt=Math.atan2(Math.abs(ankle[1]-sh[1]),Math.abs(ankle[0]-sh[0])+1e-6)*180/Math.PI
  return { elbow, offset, head, inPlank:knee>140&&tilt<40 }
}
