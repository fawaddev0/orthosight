import { SIDES, Smoother, angle, distance, penalty } from './geometry.js'
import { categoryFor } from './rep-quality.js'
const visible = (p,w,h) => Array.isArray(p) && p.length >= 3 && p.slice(0,3).every(Number.isFinite) && p[2]>=.4 && p[0]>=0 && p[0]<=w && p[1]>=0 && p[1]<=h
const tips = { range:'Extend through a comfortable range', elbow:'Keep your upper arm elevated and steady', torso:'Keep your torso steady', tempo:'Lower slowly and with control' }
export class ElbowExtensionTracker {
  constructor({arm='left'}={}) {
    if (!SIDES[arm]) throw new Error('Unsupported arm')
    this.arm=arm; this.coach={reps:[],attempts:[],stage:'POSITION'}; this.resetTracking()
  }
  resetTracking() { this.reference=null; this.calibration=null; this.pending=null; this.lastTime=null; this.lastValid=null; this.missingSince=null; this.smoother=new Smoother(.65); this.feedback=null; this.coach.stage='POSITION' }
  result(phase,cue,extra={}) { this.coach.stage=phase; return {phase,cue,depth:'—',progress:0,view:'side',rep:null,...extra} }
  update(bodies,w,h,time) {
    if (!Number.isFinite(time)) { this.resetTracking(); return this.result('POSITION','Use a side or slightly oblique view') }
    if (this.lastTime!==null && time<=this.lastTime) return this.result('TRACKING','Waiting for the next camera frame')
    if (this.lastTime!==null && time-this.lastTime>.8) this.resetTracking()
    this.lastTime=time
    const ids=SIDES[this.arm]
    if (bodies.length!==1 || !Array.isArray(bodies[0]) || bodies[0].length!==33 || !['shoulder','elbow','wrist','hip'].every(n=>visible(bodies[0][ids[n]],w,h))) {
      this.missingSince ??= time; this.lastValid=null
      if (bodies.length>1 || time-this.missingSince>.8) { this.resetTracking(); this.lastTime=time; this.missingSince=time }
      return this.result('POSITION',`Keep your ${this.arm} shoulder, elbow, wrist and hip visible; exercise alone`)
    }
    if (this.missingSince!==null && time-this.missingSince>.8) { this.resetTracking(); this.lastTime=time }
    this.missingSince=null
    const pts=this.smoother.update(bodies[0].map(p=>visible(p,w,h)?p:[0,0,0]))
    const [sh,el,wr,hip]=['shoulder','elbow','wrist','hip'].map(n=>pts[ids[n]])
    const upper=distance(sh,el), fore=distance(el,wr), torso=distance(sh,hip)
    if (Math.min(upper,fore)<h*.035 || torso<h*.08) { this.resetTracking(); return this.result('POSITION','Move closer and show your elbow and wrist in a side view') }
    const a=angle(sh,el,wr), uv=[(el[0]-sh[0])/upper,(el[1]-sh[1])/upper], tv=[(hip[0]-sh[0])/torso,(hip[1]-sh[1])/torso]
    const alignment=Math.hypot(uv[0]+tv[0],uv[1]+tv[1])
    if (!this.reference) {
      if (a<55 || a>125 || alignment>.65 || hip[1]<=sh[1] || el[1]>=sh[1]) { this.calibration=null; return this.result('POSITION','Stand tall with your upper arm overhead and your elbow bent') }
      if (!this.calibration || distance(sh,this.calibration.shoulder)>torso*.05 || Math.abs(a-this.calibration.angle)>8) this.calibration={time,shoulder:[...sh],angle:a}
      if (time-this.calibration.time<.5) return this.result('CALIBRATING','Hold your comfortable starting position briefly')
      this.reference={angle:a,shoulder:[...sh],hip:[...hip],torso,upper:uv,length:upper+fore}
    }
    const ref=this.reference, drift=Math.max(distance(sh,ref.shoulder),distance(hip,ref.hip))/ref.torso, elbow=Math.hypot(uv[0]-ref.upper[0],uv[1]-ref.upper[1])
    if (alignment>.8 || el[1]>=sh[1] || drift>.35 || elbow>.8 || Math.abs((upper+fore)/ref.length-1)>.3) { this.resetTracking(); return this.result('POSITION','Keep your body and upper arm steady; recalibrate') }
    const flex=a-ref.angle, dt=this.lastValid===null?0:time-this.lastValid; this.lastValid=time
    if (!this.pending && flex>=20) this.pending={start:time,peak:flex,elbow:0,torso:0,hold:0,holding:false,held:false,returnStart:null}
    let rep=null, rejected=null, p=this.pending
    if (p) {
      p.peak=Math.max(p.peak,flex); p.elbow=Math.max(p.elbow,elbow); p.torso=Math.max(p.torso,drift)
      if (!p.held) {
        if (flex >= (p.holding?45:55) && a >= (p.holding?140:150)) { if (p.holding) p.hold+=dt; p.holding=true; if (p.hold>=2) {p.held=true;p.returnStart=null} }
        else {p.holding=false;p.hold=0}
      }
      if (p.held && p.returnStart===null && flex<=p.peak-10) p.returnStart=time
      if (flex<=15) {
        if (p.held && p.returnStart!==null) { const attempt=this.score(p,time); this.coach.attempts.push(attempt); if (attempt.valid) {rep=attempt;this.coach.reps.push(rep)} else { rejected=`Not counted. ${tips[attempt.main_fault] || "Keep your extension controlled"}`; this.feedback={cue:rejected,until:time+2} } }
        this.pending=null
      }
    }
    p=this.pending
    const phase=p?.held?'RETURN':p?.holding?'HOLD':p?'EXTEND':'READY'
    const cue=rep?rep.cue:this.feedback?.until>time?this.feedback.cue:phase==='RETURN'?'Slowly return to your starting position':phase==='HOLD'?`Hold: ${Math.min(p.hold,2).toFixed(1)} / 2.0 seconds`:p?'Extend overhead while keeping your upper arm steady':'Start a controlled extension'
    return this.result(phase,cue,{rep,depth:`${Math.round(a)}°`,signal:a,progress:rep?100:p?Math.min(100,p.hold*50):0,points:pts,side:this.arm})
  }
  score(p,time) {
    const lost={range:penalty(p.peak,[10,70,55]),elbow:penalty(p.elbow,[35,.12,.65]),torso:penalty(p.torso,[35,.04,.3]),tempo:penalty(time-p.returnStart,[30,.9,.25])}
    const score=Math.max(0,Math.round(100-Object.values(lost).reduce((a,b)=>a+b,0))), key=Object.keys(lost).sort((a,b)=>lost[b]-lost[a])[0], main_fault=lost[key]>=3?key:null, category=categoryFor(score)
    return {rep:this.coach.reps.length+1,exercise:'elbow-extension',arm:this.arm,start_s:p.start,bottom_s:p.returnStart,time_s:time,view:'side',score,category,valid:score>=60,measured:{extension_range:p.peak,hold_s:p.hold,elbow_drift:p.elbow,torso_drift:p.torso,return_s:time-p.returnStart,tempo:time-p.returnStart},points_lost:lost,main_fault,cue:main_fault?`${category} rep. ${tips[main_fault]}`:`${category} rep — controlled extension`,live_faults:[]}
  }
}
