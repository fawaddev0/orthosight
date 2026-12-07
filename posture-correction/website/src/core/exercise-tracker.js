import { ScapulaSettingTracker } from './scapula-setting-tracker.js'
import { ElbowExtensionTracker } from './elbow-extension-tracker.js'
import { SleeperStretchTracker } from './sleeper-tracker.js'
import { CrossoverTracker } from './crossover-tracker.js'
import { ExternalRotationTracker } from './external-rotation-tracker.js'
import { SIDES, Smoother, angle, distance, joint, penalty } from './geometry.js'
import { ElbowFlexionTracker } from './elbow-flexion-tracker.js'
import { PendulumTracker } from './pendulum-tracker.js'
import { MIN_REP_SCORE, categoryFor } from './rep-quality.js'
export { MIN_REP_SCORE, categoryFor } from './rep-quality.js'

export function createExerciseTracker(exercise, options = {}) {
  const trackers = { 'scapula-setting': ScapulaSettingTracker, 'sleeper-stretch': SleeperStretchTracker, pendulum: PendulumTracker, 'crossover-arm-stretch': CrossoverTracker,
    'passive-external-rotation': ExternalRotationTracker, 'elbow-flexion': ElbowFlexionTracker, 'elbow-extension': ElbowExtensionTracker }
  const Tracker = trackers[exercise]
  return Tracker ? new Tracker(options) : new ExerciseTracker(exercise)
}

// Ankles provide the lower-leg reference for a knee angle. MediaPipe has no
// separate waist joint: its hip landmarks represent the pelvis.
export const EXERCISE_JOINTS = {
  squat: ['hip', 'knee', 'ankle'],
  pushup: ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'foot'],
}
const visible = (p, w, h, confidence = .4) => Array.isArray(p) && p.slice(0,3).length === 3 &&
  p.slice(0,3).every(Number.isFinite) && p[2] >= confidence && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h

export function requiredJointsVisible(points, exercise, side, w, h) {
  return EXERCISE_JOINTS[exercise].every(n => visible(points?.[SIDES[side][n]], w, h))
}

// Side-view floor estimate, not surface/contact recognition. Toes should be
// near the hand support level; feet on a sofa are normally well above it.
export function pushupPosition(points, side, height) {
  const j=n=>joint(points,side,n,1,1)
  const sh=j('shoulder'), hip=j('hip'), ankle=j('ankle'), foot=j('foot'), wrist=j('wrist')
  const length=distance(sh,ankle)
  if(length < height*.18) return { issue:'Use a side view with your hands and feet visible' }
  const knee=angle(hip,j('knee'),ankle)
  if(knee < 145) return { issue:'Straighten your legs into a floor plank' }
  if(foot[1] < wrist[1] - length*.08 - height*.015)
    return { issue:'Place your feet on the floor, at the same support level as your hands' }
  if(Math.abs(ankle[1]-sh[1])/length > .7)
    return { issue:'Start in a floor plank, with your hands and toes supporting you' }
  const body=Math.abs((ankle[0]-sh[0])*(sh[1]-hip[1])-(sh[0]-hip[0])*(ankle[1]-sh[1]))/(length*length)
  if(body > .18) return { issue:'Bring your hips into line with your shoulders and ankles' }
  return { length, body, foot }
}

export class ExerciseTracker {
  constructor(exercise = 'squat') {
    this.exercise = exercise
    this.coach = { reps: [], stage: 'UP' }
    this.resetTracking()
  }
  resetTracking() {
    this.reference = null
    this.calibrationStart = null
    this.pending = null
    this.side = null
    this.lastTime = null
    this.lastValidTime = null
    this.missingSince = null
    this.feedback = null
    this.smoother = new Smoother(.65)
    this.coach.stage = 'UP'
  }
  pause(time, immediate = false) {
    this.missingSince ??= time
    if (immediate || time - this.missingSince > .8) {
      this.resetTracking()
      this.missingSince = time - 1
      return { phase: 'POSITION', cue: this.exercise === 'squat' ? 'Keep your hips, knees and ankles visible' : 'Use a side view with your arms, hips, legs and toes visible', depth: '—', view: '—' }
    }
    return { phase: 'TRACKING', cue: this.feedback?.cue || 'Tracking your movement', depth: '—', view: this.reference?.view || '—' }
  }
  update(bodies, w, h, time) {
    if (!Number.isFinite(time)) return this.pause(0, true)
    if (this.lastTime !== null && time <= this.lastTime) return { phase: 'TRACKING', cue: 'Tracking your movement', depth: '—', view: this.reference?.view || '—' }
    if (this.lastTime !== null && time - this.lastTime > 1.5) this.resetTracking()
    this.lastTime = time
    // Never combine two people. A brief detector dropout, however, need not
    // throw away a valid movement or flash a new error every frame.
    if (bodies.length !== 1) return this.pause(time, bodies.length > 1)
    const raw = bodies[0]
    if (!Array.isArray(raw) || raw.length !== 33) return this.pause(time)
    if (!this.side) {
      const score = s => EXERCISE_JOINTS[this.exercise].reduce((n,k) => n + (raw[SIDES[s][k]]?.[2] || 0), 0)
      this.side = score('left') >= score('right') ? 'left' : 'right'
    }
    if (!requiredJointsVisible(raw, this.exercise, this.side, w, h)) return this.pause(time)
    let posture
    if(this.exercise === 'pushup') {
      posture=pushupPosition(raw,this.side,h)
      if(posture.issue) {
        // Do not carry an arm bend across an elevated-feet or non-plank pose.
        this.resetTracking()
        return { phase:'POSITION',depth:'—',view:'side',cue:posture.issue }
      }
    }
    if (this.missingSince !== null && time - this.missingSince > .8) {
      this.resetTracking()
      return this.update(bodies,w,h,time)
    }
    this.missingSince = null
    const clean = raw.map(p => Array.isArray(p) && p.slice(0,3).every(Number.isFinite) ? p : [0,0,0])
    const pts = this.smoother.update(clean)
    const j = n => joint(pts, this.side, n, 1, 1)
    const primary = this.exercise === 'squat' ? angle(j('hip'),j('knee'),j('ankle')) : angle(j('shoulder'),j('elbow'),j('wrist'))
    const scale = this.exercise === 'squat' ? distance(j('knee'),j('ankle')) : distance(j('shoulder'),j('hip'))
    // Only reject near-degenerate/tiny detections, not normal full-body framing.
    if (scale < h * .025) return this.pause(time)
    const anchor = this.exercise === 'squat' ? j('ankle') : j('wrist')
    const gap = this.exercise === 'squat' ? j('ankle')[1]-j('hip')[1] : 0
    if (this.exercise === 'squat' && distance(j('hip'),j('knee')) + scale < h * .12) return this.pause(time)
    if (this.exercise === 'squat' && gap <= scale * .15) return this.pause(time)
    const horizontal = this.exercise !== 'pushup' || Math.abs(j('shoulder')[1]-j('hip')[1]) < scale * .85
    if (!this.reference) {
      if (primary < 140 || !horizontal) {
        this.calibrationStart=null
        return { phase:'POSITION', depth:`${Math.round(primary)}°`, view:'—', cue:this.exercise === 'squat' ? 'Stand comfortably upright to begin' : 'Start in a plank with arms extended' }
      }
      if (this.calibrationStart === null) this.calibrationStart = time
      if(time - this.calibrationStart < .25) return { phase:'CALIBRATING',depth:`${Math.round(primary)}°`,view:'—',cue:'Getting ready to track your movement' }
      const other = this.side === 'left' ? 'right' : 'left'
      const front = this.exercise === 'squat' && requiredJointsVisible(raw,'squat',other,w,h) &&
        Math.abs(raw[23][0]-raw[24][0]) > scale * .35
      this.reference = { angle:primary, gap, scale, anchor, shoulderY:j('shoulder')[1], bodyLength:posture?.length, foot:posture?.foot, view:front?'front':'side' }
    }
    const ref = this.reference
    // Wide tolerance for normal tracking jitter, but discard actual walking
    // or a change of subject instead of merging it into a squat.
    if (distance(anchor, ref.anchor) > ref.scale * .65 || Math.abs(scale/ref.scale-1) > .55 || !horizontal) {
      this.resetTracking()
      return { phase:'POSITION',depth:'—',view:'—',cue:'Settle into position when you are ready' }
    }
    if(this.exercise==='pushup' && distance(posture.foot,ref.foot) > ref.bodyLength*.12) {
      this.resetTracking()
      return {phase:'POSITION',depth:'—',view:'side',cue:'Keep your hands and toes planted on the floor'}
    }
    const drop = this.exercise === 'squat' ? Math.max(0,(ref.gap-gap)/ref.gap) : 0
    const value = ref.view === 'front' ? Math.max(40,180-220*drop) : primary
    const top = ref.view === 'front' ? drop < .10 : primary >= ref.angle - 15
    const moving = ref.view === 'front' ? drop > .08 : primary < ref.angle - 18
    if (!this.pending && moving) this.pending = { start:time, bottom:time, min:value, maxDrop:drop, maxChestDrop:0, maxBody:0, topAngle:ref.angle }
    let rep = null
    if (this.pending) {
      const p = this.pending
      if(value < p.min) { p.min=value; p.bottom=time }
      p.maxDrop=Math.max(p.maxDrop,drop)
      if(this.exercise==='pushup') {
        p.maxChestDrop=Math.max(p.maxChestDrop,(j('shoulder')[1]-ref.shoulderY)/ref.bodyLength)
        p.maxBody=Math.max(p.maxBody,posture.body)
      }
      if(time-p.start > 15) this.pending=null
      else if(top) {
        // First recognize a completed movement, then require the minimum
        // quality score before emitting or recording a counted rep.
        const excursion = this.exercise==='pushup'
          ? p.min <= 125 && ref.angle-p.min >= 40 && p.maxChestDrop >= .04
          : ref.view === 'front' ? p.maxDrop > .10 : ref.angle-p.min >= 25
        if(excursion && time-p.start >= .3 && (this.exercise !== 'squat' || p.maxDrop >= .05)) {
          const attempt=this.score(p,time,ref.view)
          if (attempt.score >= MIN_REP_SCORE) {
            rep=attempt
            this.coach.reps.push(rep)
          }
          this.feedback={cue:rep ? rep.cue : `Not counted. ${attempt.cue.replace(/^Bad rep\. /, '')}`,until:time+2}
        }
        this.pending=null
      }
    }
    this.coach.stage=this.pending?'DOWN':'UP'
    this.lastValidTime=time
    return { rep, phase:this.coach.stage, view:ref.view, depth:`${Math.round(value)}°`,
      cue:this.feedback?.until > time ? this.feedback.cue : this.pending ? this.exercise==='pushup' && this.pending.min>125 ? 'Lower your chest further, then press back up' : 'Return to your starting position' : 'Ready for your next rep', points:pts, side:this.side }
  }
  score(p,time,view) {
    const tempo=p.bottom-p.start
    const lost = this.exercise === 'squat'
      ? { depth:penalty(p.min,[60,95,145]), hip:penalty(p.maxDrop,[20,.20,.05],true), tempo:penalty(tempo,[20,.6,.15],true) }
      : { depth:penalty(p.min,[50,95,145]), body:penalty(p.maxBody,[15,.06,.15]), lockout:penalty(p.topAngle,[15,155,130],true), tempo:penalty(tempo,[20,.5,.1],true) }
    const score=Math.max(0,Math.round(100-Object.values(lost).reduce((a,b)=>a+b,0)))
    const category=categoryFor(score)
    const fault=Object.keys(lost).sort((a,b)=>lost[b]-lost[a])[0]
    const tips={depth:this.exercise==='squat'?'Try a little more depth':'Try lowering your chest a little more',body:'Keep your hips in line with your shoulders and ankles',hip:'Try lowering your hips a little more',tempo:'Try a slower, controlled descent',lockout:'Extend your arms a little more at the top'}
    return { rep:this.coach.reps.length+1, start_s:p.start, bottom_s:p.bottom, time_s:time,view,score,category,valid:category!=='Bad',
      measured:{depth:p.min,hip_drop:p.maxDrop,tempo,...(this.exercise==='pushup'?{body:p.maxBody,chest_drop:p.maxChestDrop}:{})},points_lost:lost,main_fault:lost[fault]>=3?fault:null,
      cue:category==='Best'?'Best rep — great control':`${category} rep. ${tips[fault]}`,live_faults:[] }
  }
}
